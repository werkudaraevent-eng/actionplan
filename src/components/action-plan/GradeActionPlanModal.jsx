import { useState, useEffect, useRef } from 'react';
import { X, Star, CheckCircle, RotateCcw, Loader2, ExternalLink, FileText, AlertTriangle, Building2, Calendar, User, Clock, FileCheck, Info, Pencil, Flame, Target, XCircle, CircleArrowRight, Ban, Gavel, Link2, Image, FileSpreadsheet, Sparkles, Copy, BrainCircuit } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanyContext } from '../../context/CompanyContext';
import { supabase } from '../../lib/supabase';
import { getPicDisplayName } from '../../utils/picUtils';
import { usePicProfiles } from '../../hooks/usePicProfiles';
import CarryOverHistorySection from './CarryOverHistorySection';
import { fetchCarryOverSettings } from '../../utils/resolutionWizardUtils';
import { checkCarryOverDuplicate, getNextMonthYear } from '../../utils/carryOverDuplicateCheck';
import { useAiAssessments } from '../../hooks/useAiAssessments';
import { useDialogA11y } from '../../hooks/useDialogA11y';

// Helper function for priority badge styling
const getPriorityStyle = (priority) => {
  const p = (priority || '').toLowerCase();
  if (p.includes('ultra') || p.includes('uh')) {
    return { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', icon: true };
  }
  if (p.includes('high') || p === 'h') {
    return { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', icon: false };
  }
  if (p.includes('medium') || p === 'm') {
    return { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', icon: false };
  }
  if (p.includes('low') || p === 'l') {
    return { bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200', icon: false };
  }
  return { bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200', icon: false };
};

// Evidence bucket name — must match EvidenceManager.jsx
const EVIDENCE_BUCKET = 'evidence-attachments';

// Derive download URL from the storage path at render time (3-tier resolution)
function getReliableFileUrl(item) {
  let storagePath = item.storage_path || item.path;
  if (!storagePath && item.url) {
    try {
      const marker = `/object/public/${EVIDENCE_BUCKET}/`;
      const idx = item.url.indexOf(marker);
      if (idx !== -1) {
        storagePath = decodeURIComponent(item.url.substring(idx + marker.length));
      }
    } catch { /* fall through to item.url */ }
  }
  if (item.type === 'file' && storagePath) {
    const { data } = supabase.storage.from(EVIDENCE_BUCKET).getPublicUrl(storagePath);
    return data.publicUrl;
  }
  return item.url;
}

// Helper to detect if a string is a valid URL
const isUrl = (string) => {
  if (!string) return false;
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
};

// Helper: file type icon for attachments
const getAttachmentIcon = (item) => {
  if (item.type === 'link') return <Link2 className="w-4 h-4 text-indigo-500" />;
  const mime = item.mime || '';
  if (mime.startsWith('image/')) return <Image className="w-4 h-4 text-blue-500" />;
  if (mime === 'application/pdf') return <FileText className="w-4 h-4 text-red-500" />;
  if (mime.includes('spreadsheet') || mime.includes('csv')) return <FileSpreadsheet className="w-4 h-4 text-green-600" />;
  return <FileText className="w-4 h-4 text-orange-500" />;
};

// Helper: format file size
const formatFileSize = (bytes) => {
  if (!bytes || typeof bytes !== 'number') return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const formatTokenCount = (value) => {
  if (value == null) return '—';
  return Number(value).toLocaleString();
};

const verdictLabel = {
  approve: 'Approve',
  revision: 'Request Revision',
  carry_over: 'Carry Over',
  fail: 'Fail / Drop',
};

export default function GradeActionPlanModal({ isOpen, onClose, onGrade, plan }) {
  const { profile } = useAuth();
  const { activeCompanyId } = useCompanyContext();
  const [score, setScore] = useState(85);
  const [feedback, setFeedback] = useState('');
  const [loading, setLoading] = useState(false);
  const {
    analyzeEvidence,
    latestAssessment,
    cached: aiCached,
    loading: aiLoading,
    error: aiError,
    reset: resetAiAssessment,
  } = useAiAssessments();

  // Resolve PIC display name from UUIDs
  const { profileMap } = usePicProfiles(plan ? [plan] : []);
  const picDisplayName = plan ? getPicDisplayName(plan, profileMap) : '—';

  // Verdict state for failed plans
  const [verdict, setVerdict] = useState(null); // null | 'revision' | 'carry_over' | 'failed'
  const [revisionDays, setRevisionDays] = useState(3); // Configurable grace period (days)
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [carryOverSettings, setCarryOverSettings] = useState(null);

  // Failure reason for a plan the department reported Achieved but that falls short at review.
  // The department was never asked why, so the reviewer picks the category, from the same list
  // the department uses when it marks a plan Not Achieved itself.
  const [failureReasons, setFailureReasons] = useState([]);
  const [failureCategory, setFailureCategory] = useState('');
  const [failureOther, setFailureOther] = useState('');
  const [showReasonError, setShowReasonError] = useState(false);

  // Validation & Confirmation states
  const [showError, setShowError] = useState(false);
  const [showConfirmReject, setShowConfirmReject] = useState(false);
  const [showConfirmVerdict, setShowConfirmVerdict] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);
  const duplicateConfirmedRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Dynamic grading settings from system_settings (granular per-priority thresholds)
  const [gradingConfig, setGradingConfig] = useState({
    strict: false, thresholdUH: 100, thresholdH: 100, thresholdM: 80, thresholdL: 70
  });

  // Fetch grading config when modal opens
  useEffect(() => {
    if (!isOpen) return;
    // MULTI-TENANT: scope grading config to active company
    let query = supabase
      .from('system_settings')
      .select('is_strict_grading_enabled, threshold_uh, threshold_h, threshold_m, threshold_l');

    if (activeCompanyId) {
      query = query.eq('company_id', activeCompanyId);
    } else {
      query = query.eq('id', 1);
    }

    query.maybeSingle()
      .then(({ data }) => {
        if (data) {
          setGradingConfig({
            strict: data.is_strict_grading_enabled ?? false,
            thresholdUH: data.threshold_uh ?? 100,
            thresholdH: data.threshold_h ?? 100,
            thresholdM: data.threshold_m ?? 80,
            thresholdL: data.threshold_l ?? 70,
          });
        }
      });
  }, [isOpen, activeCompanyId]);

  // The plan's own company: in the holding view the active company is not the plan's.
  const reasonCompanyId = plan?.company_id || activeCompanyId;
  useEffect(() => {
    if (!isOpen || !reasonCompanyId) return;
    supabase
      .from('dropdown_options')
      .select('id, label, sort_order')
      .eq('category', 'failure_reason')
      .eq('is_active', true)
      .eq('company_id', reasonCompanyId)
      .order('sort_order', { ascending: true })
      .then(({ data, error }) => {
        if (error) console.error('[GradeModal] Failed to fetch failure reasons:', error);
        setFailureReasons(data || []);
      });
  }, [isOpen, reasonCompanyId]);

  // CRITICAL: Reset all state when modal opens or plan changes
  useEffect(() => {
    if (isOpen && plan) {
      const limit = plan.max_possible_score && plan.max_possible_score < 100 ? plan.max_possible_score : 100;
      const initialScore = plan.quality_score ?? Math.min(85, limit);
      setScore(Math.min(initialScore, limit));
      setFeedback('');
      setVerdict(null);
      setErrorMessage('');
      setShowError(false);
      setShowConfirmReject(false);
      setShowConfirmVerdict(false);
      setShowDuplicateConfirm(false);
      duplicateConfirmedRef.current = false;
      setLoading(false);
      setDuplicateWarning(null);
      setCheckingDuplicate(false);
      setFailureCategory('');
      setFailureOther('');
      setShowReasonError(false);
      resetAiAssessment();

      // Fetch carry-over settings for isFinal detection
      fetchCarryOverSettings()
        .then(setCarryOverSettings)
        .catch(() => setCarryOverSettings(null));
    }
  }, [isOpen, plan?.id, resetAiAssessment]);

  const dialogRef = useDialogA11y({ isOpen: isOpen && Boolean(plan), onClose, disabled: loading });
  const rejectDialogRef = useDialogA11y({ isOpen: isOpen && showConfirmReject, onClose: () => setShowConfirmReject(false) });
  const verdictDialogRef = useDialogA11y({ isOpen: isOpen && showConfirmVerdict, onClose: () => setShowConfirmVerdict(false) });
  const duplicateDialogRef = useDialogA11y({
    isOpen: isOpen && showDuplicateConfirm && Boolean(duplicateWarning),
    onClose: () => setShowDuplicateConfirm(false),
  });
  if (!isOpen || !plan) return null;

  // Effective max score — capped for carry-over items
  const scoreLimit = plan.max_possible_score && plan.max_possible_score < 100 ? plan.max_possible_score : 100;
  const isCapped = scoreLimit < 100;

  // Dynamic grading: determine target per priority and whether current score meets it
  const categoryUpper = (plan.category || '').toUpperCase();
  const isUltraHigh = categoryUpper.includes('UH') || categoryUpper.includes('ULTRA');
  const isHigh = !isUltraHigh && (categoryUpper.startsWith('H') || categoryUpper === 'HIGH');
  const isMedium = categoryUpper.startsWith('M') || categoryUpper === 'MEDIUM';
  // Low = anything else (including unknown) when strict mode is on

  // Select the right threshold for this priority
  const selectedThreshold = gradingConfig.strict
    ? (isUltraHigh ? gradingConfig.thresholdUH
      : isHigh ? gradingConfig.thresholdH
        : isMedium ? gradingConfig.thresholdM
          : gradingConfig.thresholdL)
    : null;

  // Fairness: cap threshold at plan's max possible score (carry-over items)
  const targetScore = selectedThreshold != null ? Math.min(selectedThreshold, scoreLimit) : null;
  const meetsTarget = targetScore != null ? score >= targetScore : true;
  const strictNotAchieved = gradingConfig.strict && !meetsTarget;
  const priorityLabel = isUltraHigh ? 'Ultra High' : isHigh ? 'High' : isMedium ? 'Medium' : 'Low';

  const getScoreColor = (value) => {
    if (gradingConfig.strict && targetScore != null) {
      return value >= targetScore ? 'text-emerald-600' : 'text-rose-600';
    }
    if (value >= 90) return 'text-green-600';
    if (value >= 70) return 'text-amber-600';
    return 'text-red-600';
  };

  const getScoreLabel = (value) => {
    if (value >= 90) return 'Excellent';
    if (value >= 80) return 'Good';
    if (value >= 70) return 'Satisfactory';
    if (value >= 60) return 'Needs Improvement';
    return 'Below Standard';
  };

  const getScoreBgColor = (value) => {
    // In strict mode, use green/red based on target threshold
    if (gradingConfig.strict && targetScore != null) {
      return value >= targetScore ? 'bg-emerald-500' : 'bg-rose-500';
    }
    if (value >= 90) return 'bg-green-500';
    if (value >= 70) return 'bg-amber-500';
    return 'bg-red-500';
  };

  // Derived: will this score result in "Not Achieved"?
  const willFail = gradingConfig.strict ? strictNotAchieved : false;
  // Carry over and drop close the month as Not Achieved, so they need a reason; a revision hands
  // the plan back instead. With no reasons configured there is nothing to pick, so it is not required.
  const needsFailureReason = willFail && (verdict === 'carry_over' || verdict === 'failed') && failureReasons.length > 0;
  const failureReasonComplete = failureCategory !== '' && (failureCategory !== 'Other' || failureOther.trim().length >= 3);
  const aiResult = latestAssessment?.analysis_result || null;
  const estimatedPromptTokens = Math.ceil(JSON.stringify({
    goal_strategy: plan.goal_strategy,
    action_plan: plan.action_plan,
    indicator: plan.indicator,
    target_evidence: plan.evidence,
    outcome_link: plan.outcome_link,
    remark: plan.remark,
    attachments: Array.isArray(plan.attachments) ? plan.attachments.slice(0, 3).map((item) => ({
      type: item.type,
      name: item.name || item.title,
      mime: item.mime,
      size: item.size,
      url: item.type === 'link' ? item.url : undefined,
    })) : [],
  }).length / 4);

  const handleAnalyzeEvidence = (force = false) => {
    analyzeEvidence(plan.id, { force });
  };

  const handleCopyAiFeedback = () => {
    if (!aiResult) return;
    const notes = [
      aiResult.summary,
      aiResult.rationale && `Rationale: ${aiResult.rationale}`,
      Array.isArray(aiResult.missing_evidence) && aiResult.missing_evidence.length > 0
        ? `Missing evidence: ${aiResult.missing_evidence.join('; ')}`
        : null,
      Array.isArray(aiResult.risks_or_inconsistencies) && aiResult.risks_or_inconsistencies.length > 0
        ? `Risks: ${aiResult.risks_or_inconsistencies.join('; ')}`
        : null,
    ].filter(Boolean).join('\n\n');
    setFeedback((prev) => prev ? `${prev}\n\n${notes}` : notes);
  };

  const handleApprove = async () => {
    const clampedScore = Math.min(score, scoreLimit);
    // In strict mode, status is determined by whether score meets target
    const status = gradingConfig.strict
      ? (meetsTarget ? 'Achieved' : 'Not Achieved')
      : 'Achieved';

    // If this will result in "Not Achieved", show verdict confirmation first
    if (status === 'Not Achieved') {
      // Revision verdict requires feedback (admin must explain what needs fixing)
      if (verdict === 'revision' && (!feedback || feedback.trim() === '')) {
        setShowError(true);
        return;
      }
      if (needsFailureReason && !failureReasonComplete) {
        setShowReasonError(true);
        return;
      }
      setShowConfirmVerdict(true);
      return;
    }

    // Normal approval (Achieved)
    setLoading(true);
    setErrorMessage('');
    try {
      await onGrade(plan.id, {
        status,
        quality_score: clampedScore,
        admin_feedback: feedback.trim() || null,
        reviewed_by: profile?.id,
        reviewed_at: new Date().toISOString()
      });
      onClose();
    } catch (error) {
      console.error('Grade error:', error);
      setErrorMessage('Failed to grade: ' + (error.message || 'Unknown error'));
    }
    setLoading(false);
  };

  // Execute the verdict after admin confirms
  const handleConfirmVerdict = async () => {
    // Intercept: if carry_over with duplicate warning, show duplicate confirmation first
    if (verdict === 'carry_over' && duplicateWarning && !duplicateConfirmedRef.current) {
      setShowConfirmVerdict(false);
      setShowDuplicateConfirm(true);
      return;
    }
    duplicateConfirmedRef.current = false;

    setShowConfirmVerdict(false);
    setLoading(true);
    setErrorMessage('');
    const clampedScore = Math.min(score, scoreLimit);
    try {
      await onGrade(plan.id, {
        status: 'Not Achieved',
        quality_score: clampedScore,
        admin_feedback: feedback.trim() || null,
        reviewed_by: profile?.id,
        reviewed_at: new Date().toISOString(),
        _verdict: verdict, // Special field processed by gradePlan in hook
        _revisionDays: verdict === 'revision' ? revisionDays : undefined, // Grace period for revision
        _failureReason: needsFailureReason ? {
          gap_category: failureCategory,
          specify_reason: failureCategory === 'Other' ? failureOther.trim() : null,
        } : undefined,
      });
      onClose();
    } catch (error) {
      console.error('Verdict grade error:', error);
      setErrorMessage('Failed to apply verdict: ' + (error.message || 'Unknown error'));
    }
    setLoading(false);
  };

  const handleRequestRevisionClick = () => {
    if (!feedback || feedback.trim() === '') {
      setShowError(true);
      return;
    }
    setShowConfirmReject(true);
  };

  const handleConfirmReject = async () => {
    setShowConfirmReject(false);
    setLoading(true);
    setErrorMessage('');
    try {
      await onGrade(plan.id, {
        status: 'On Progress',
        quality_score: null,
        admin_feedback: feedback.trim(),
        submission_status: 'draft',
        reviewed_by: profile?.id,
        reviewed_at: new Date().toISOString()
      });
      onClose();
    } catch (error) {
      console.error('Reject error:', error);
      setErrorMessage('Failed to request revision: ' + (error.message || 'Unknown error'));
    }
    setLoading(false);
  };

  const handleFeedbackChange = (e) => {
    setFeedback(e.target.value);
    if (showError) setShowError(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
      {/* Main Container - Fixed height with flex column */}
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1} className="outline-none bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">

        {/* Determine mode */}
        {(() => {
          const isUpdateMode = plan.quality_score != null;
          return (
            <>
              {/* SECTION 1: STICKY HEADER - Context/Metadata (Does NOT scroll) */}
              <div className={`p-5 border-b border-gray-200 shrink-0 rounded-t-xl ${isUpdateMode
                ? 'bg-gradient-to-r from-blue-50 to-indigo-50'
                : 'bg-gradient-to-r from-purple-50 to-indigo-50'
                }`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    {isUpdateMode ? (
                      <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                        <Pencil className="w-5 h-5 text-blue-600" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                        <Star className="w-5 h-5 text-purple-600" />
                      </div>
                    )}
                    <div>
                      <h2 className="text-xl font-bold text-gray-800">
                        {isUpdateMode ? 'Update Assessment' : 'New Assessment'}
                      </h2>
                      <p className="text-sm text-gray-500">
                        {isUpdateMode ? 'Modify existing grade' : 'Evaluate submission quality'}
                      </p>
                    </div>
                  </div>
                  <button aria-label="Close" onClick={onClose} className="p-2 hover:bg-white/50 rounded-lg transition-colors">
                    <X className="w-5 h-5 text-gray-500" aria-hidden="true" />
                  </button>
                </div>

                {/* Metadata Grid - Always visible */}
                <div className="grid grid-cols-4 gap-3">
                  <div className="bg-white/70 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-1.5 text-gray-500 text-xs mb-0.5">
                      <Building2 className="w-3 h-3" />
                      Department
                    </div>
                    <p className="font-semibold text-gray-800 text-sm">{plan.department_code}</p>
                  </div>
                  <div className="bg-white/70 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-1.5 text-gray-500 text-xs mb-0.5">
                      <Calendar className="w-3 h-3" />
                      Month
                    </div>
                    <p className="font-semibold text-gray-800 text-sm">{plan.month}</p>
                  </div>
                  <div className="bg-white/70 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-1.5 text-gray-500 text-xs mb-0.5">
                      <User className="w-3 h-3" />
                      PIC
                    </div>
                    <p className="font-semibold text-gray-800 text-sm truncate" title={picDisplayName}>{picDisplayName}</p>
                  </div>
                  <div className="bg-white/70 rounded-lg px-3 py-2">
                    <div className="flex items-center gap-1.5 text-gray-500 text-xs mb-0.5">
                      <Clock className="w-3 h-3" />
                      Submitted
                    </div>
                    <p className="font-semibold text-gray-800 text-sm">
                      {plan.updated_at ? new Date(plan.updated_at).toLocaleDateString() : '—'}
                    </p>
                  </div>
                </div>
              </div>

              {/* SECTION 2: SCROLLABLE BODY - Content */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5">

                {/* CARRY-OVER HISTORY SECTION (replaces old penalty banner) */}
                {isCapped && (
                  <CarryOverHistorySection plan={plan} settings={carryOverSettings} />
                )}

                {/* UPDATE MODE SAFETY BANNER */}
                {isUpdateMode && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-start gap-3">
                    <Info className="w-5 h-5 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <h4 className="font-bold text-blue-800 text-sm">Update Mode Active</h4>
                      <p className="text-sm text-blue-700 mt-1">
                        Current Score: <span className="font-bold text-lg">{plan.quality_score}</span>
                        {plan.reviewed_at && (
                          <span className="opacity-75 ml-2">
                            (Graded on {new Date(plan.reviewed_at).toLocaleDateString()})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-blue-600 mt-1">
                        Submitting will overwrite the existing score and feedback.
                      </p>
                    </div>
                  </div>
                )}

                {/* Strategic Context Section */}
                {(plan.category || plan.area_focus || plan.goal_strategy) && (
                  <div className="flex flex-col gap-3 p-4 bg-slate-50 rounded-lg border border-slate-200">
                    {/* Row 1: Priority & Focus Area Badges */}
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Priority Badge */}
                      {plan.category && (() => {
                        const style = getPriorityStyle(plan.category);
                        return (
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${style.bg} ${style.text} ${style.border}`}>
                            {style.icon && <Flame className="w-3 h-3" />}
                            {plan.category}
                          </span>
                        );
                      })()}

                      {/* Focus Area Badge */}
                      {plan.area_focus && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-200 text-gray-700 border border-gray-300">
                          <Target className="w-3 h-3" />
                          {plan.area_focus}
                        </span>
                      )}
                    </div>

                    {/* Row 2: Strategic Goal */}
                    {plan.goal_strategy && (
                      <div>
                        <h4 className="text-xs uppercase tracking-wider text-gray-500 font-semibold mb-1">Strategic Goal</h4>
                        <p className="text-sm text-gray-800 font-medium leading-snug">{plan.goal_strategy}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* The Reference - Action Plan, Indicator & Target Evidence */}
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-4">
                  <div>
                    <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Action Plan</p>
                    <p className="text-gray-800 font-medium">{plan.action_plan}</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-gray-200">
                    <div>
                      <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">KPI / Indicator</p>
                      <p className="text-gray-700 text-sm">{plan.indicator}</p>
                    </div>

                    {/* Target Evidence - What the reviewer should check against */}
                    <div>
                      <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1 flex items-center gap-1">
                        <FileCheck className="w-3 h-3" />
                        Target Evidence
                      </p>
                      <p className="text-gray-700 text-sm font-medium bg-emerald-50/50 px-2 py-1.5 rounded border border-emerald-100">
                        {plan.evidence || "No specific evidence format specified"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* The Evidence */}
                <div>
                  <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-blue-500" />
                    Submission Evidence
                  </h3>

                  {/* Multi-Attachment Evidence List */}
                  {Array.isArray(plan.attachments) && plan.attachments.length > 0 ? (
                    <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                      <p className="text-xs text-gray-600 mb-2 font-medium">
                        Evidence Attachments ({plan.attachments.length})
                      </p>
                      <div className="border border-gray-200 rounded-lg divide-y divide-gray-100 bg-white overflow-hidden">
                        {plan.attachments.map((item, idx) => (
                          <a
                            key={idx}
                            href={getReliableFileUrl(item)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 px-3 py-2.5 hover:bg-blue-50 transition-colors group"
                          >
                            {getAttachmentIcon(item)}
                            <span className="flex-1 min-w-0 text-sm text-gray-800 font-medium truncate group-hover:text-blue-600 transition-colors">
                              {item.name || item.title || item.url}
                            </span>
                            {item.type === 'file' && item.size && (
                              <span className="text-xs text-gray-500 flex-shrink-0">{formatFileSize(item.size)}</span>
                            )}
                            <span className={`text-xs font-semibold uppercase px-1.5 py-0.5 rounded flex-shrink-0 ${item.type === 'file' ? 'bg-gray-100 text-gray-500' : 'bg-indigo-50 text-indigo-500'
                              }`}>
                              {item.type}
                            </span>
                            <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-500 flex-shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  ) : plan.outcome_link ? (
                    /* Legacy Fallback: Single outcome_link */
                    <div className="bg-blue-50 rounded-lg p-4 border border-blue-100">
                      <p className="text-xs text-gray-600 mb-2 font-medium">Proof of Evidence:</p>
                      {isUrl(plan.outcome_link) ? (
                        <a
                          href={plan.outcome_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-700 flex items-center gap-1.5 text-sm font-medium break-all"
                        >
                          <ExternalLink className="w-4 h-4 shrink-0" />
                          {plan.outcome_link}
                        </a>
                      ) : (
                        <p className="text-gray-800 text-sm">{plan.outcome_link}</p>
                      )}
                    </div>
                  ) : (
                    <div className="bg-amber-50 rounded-lg p-4 text-amber-700 text-sm border border-amber-100">
                      ⚠️ No proof of evidence provided
                    </div>
                  )}

                  {plan.remark && (
                    <div className="mt-3">
                      <p className="text-xs text-gray-600 mb-1 font-medium">Staff Remarks:</p>
                      <p className="text-gray-800 text-sm bg-gray-50 rounded-lg p-3 border border-gray-100">{plan.remark}</p>
                    </div>
                  )}
                </div>

                {/* AI Evidence Assessment */}
                <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50 to-white p-4 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                        <BrainCircuit className="w-5 h-5 text-indigo-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                          AI Evidence Assessment
                          {aiCached && <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">Cached</span>}
                        </h3>
                        <p className="text-xs text-gray-500 mt-0.5">AI compares target evidence with submitted proof. Advisory only.</p>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleAnalyzeEvidence(false)}
                        disabled={aiLoading}
                        className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium flex items-center gap-2 disabled:opacity-50"
                      >
                        {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                        {latestAssessment ? 'Analyze' : 'Analyze Evidence'}
                      </button>
                      {latestAssessment && (
                        <button
                          type="button"
                          onClick={() => handleAnalyzeEvidence(true)}
                          disabled={aiLoading}
                          className="px-3 py-2 border border-indigo-200 text-indigo-700 rounded-lg hover:bg-indigo-50 transition-colors text-sm font-medium disabled:opacity-50"
                        >
                          Re-analyze
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                    <div className="bg-white rounded-lg border border-indigo-100 px-3 py-2">
                      <p className="text-gray-500">Pre-call estimate</p>
                      <p className="font-bold text-gray-800">~{formatTokenCount(estimatedPromptTokens)}</p>
                    </div>
                    <div className="bg-white rounded-lg border border-indigo-100 px-3 py-2">
                      <p className="text-gray-500">Input tokens</p>
                      <p className="font-bold text-gray-800">{latestAssessment?.is_estimate ? '~' : ''}{formatTokenCount(latestAssessment?.input_tokens)}</p>
                    </div>
                    <div className="bg-white rounded-lg border border-indigo-100 px-3 py-2">
                      <p className="text-gray-500">Output tokens</p>
                      <p className="font-bold text-gray-800">{latestAssessment?.is_estimate ? '~' : ''}{formatTokenCount(latestAssessment?.output_tokens)}</p>
                    </div>
                    <div className="bg-white rounded-lg border border-indigo-100 px-3 py-2">
                      <p className="text-gray-500">Total tokens</p>
                      <p className="font-bold text-gray-800">{latestAssessment?.is_estimate ? '~' : ''}{formatTokenCount(latestAssessment?.total_tokens)}</p>
                    </div>
                  </div>

                  {aiError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
                      <span>{aiError}</span>
                    </div>
                  )}

                  {aiResult && (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div className="bg-white rounded-lg border border-gray-100 p-3">
                          <p className="text-xs text-gray-500 mb-1">Evidence Match</p>
                          <p className="text-2xl font-bold text-indigo-700">{aiResult.evidence_match_score ?? '—'}%</p>
                        </div>
                        <div className="bg-white rounded-lg border border-gray-100 p-3">
                          <p className="text-xs text-gray-500 mb-1">Suggested Score</p>
                          <p className="text-2xl font-bold text-gray-800">
                            {aiResult.recommended_score_min != null && aiResult.recommended_score_max != null
                              ? `${aiResult.recommended_score_min}–${aiResult.recommended_score_max}`
                              : '—'}
                          </p>
                        </div>
                        <div className="bg-white rounded-lg border border-gray-100 p-3">
                          <p className="text-xs text-gray-500 mb-1">Suggested Verdict</p>
                          <p className="text-sm font-bold text-gray-800">{verdictLabel[aiResult.recommended_verdict] || '—'}</p>
                          <p className="text-xs text-gray-500 mt-1">Confidence: {aiResult.confidence || 'low'}</p>
                        </div>
                      </div>

                      <div className="bg-white rounded-lg border border-gray-100 p-3">
                        <p className="text-xs font-semibold text-gray-500 uppercase mb-1">Summary</p>
                        <p className="text-sm text-gray-700">{aiResult.summary}</p>
                        {aiResult.rationale && <p className="text-xs text-gray-500 mt-2">{aiResult.rationale}</p>}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {Array.isArray(aiResult.missing_evidence) && aiResult.missing_evidence.length > 0 && (
                          <div className="bg-amber-50 rounded-lg border border-amber-100 p-3">
                            <p className="text-xs font-semibold text-amber-700 uppercase mb-2">Missing Evidence</p>
                            <ul className="list-disc pl-4 text-sm text-amber-800 space-y-1">
                              {aiResult.missing_evidence.map((item, idx) => <li key={idx}>{item}</li>)}
                            </ul>
                          </div>
                        )}
                        {Array.isArray(aiResult.risks_or_inconsistencies) && aiResult.risks_or_inconsistencies.length > 0 && (
                          <div className="bg-rose-50 rounded-lg border border-rose-100 p-3">
                            <p className="text-xs font-semibold text-rose-700 uppercase mb-2">Risks / Inconsistencies</p>
                            <ul className="list-disc pl-4 text-sm text-rose-800 space-y-1">
                              {aiResult.risks_or_inconsistencies.map((item, idx) => <li key={idx}>{item}</li>)}
                            </ul>
                          </div>
                        )}
                      </div>

                      {Array.isArray(aiResult.follow_up_questions) && aiResult.follow_up_questions.length > 0 && (
                        <div className="bg-blue-50 rounded-lg border border-blue-100 p-3">
                          <p className="text-xs font-semibold text-blue-700 uppercase mb-2">Follow-up Questions</p>
                          <ul className="list-disc pl-4 text-sm text-blue-800 space-y-1">
                            {aiResult.follow_up_questions.map((item, idx) => <li key={idx}>{item}</li>)}
                          </ul>
                        </div>
                      )}

                      {Array.isArray(aiResult.limitations) && aiResult.limitations.length > 0 && (
                        <div className="bg-gray-50 rounded-lg border border-gray-200 p-3">
                          <p className="text-xs font-semibold text-gray-500 uppercase mb-2">Limitations</p>
                          <ul className="list-disc pl-4 text-xs text-gray-600 space-y-1">
                            {aiResult.limitations.map((item, idx) => <li key={idx}>{item}</li>)}
                          </ul>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={handleCopyAiFeedback}
                        className="px-3 py-2 border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium flex items-center gap-2"
                      >
                        <Copy className="w-4 h-4" />
                        Copy AI note to review
                      </button>
                    </div>
                  )}
                </div>

                {/* The Grading Form */}
                <div className="space-y-5 pt-2">
                  {/* Score Slider */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="font-semibold text-gray-800 flex items-center gap-2">
                        <Star className="w-4 h-4 text-yellow-500" />
                        Verification Score
                        {isCapped && (
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${scoreLimit <= 50 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                            Max {scoreLimit}
                          </span>
                        )}
                      </label>
                      <div className="flex items-center gap-2">
                        <span className={`text-3xl font-bold ${getScoreColor(score)}`}>{score}</span>
                        {isCapped && <span className="text-lg text-gray-500 font-medium">/ {scoreLimit}</span>}
                        <span className={`text-sm px-2 py-0.5 rounded-full ${score >= 90 ? 'bg-green-100 text-green-700' :
                          score >= 70 ? 'bg-amber-100 text-amber-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                          {getScoreLabel(score)}
                        </span>
                      </div>
                    </div>

                    {/* Custom Slider */}
                    <div className="relative">

                      {/* Target Badge — strict mode indicator */}
                      {gradingConfig.strict && targetScore != null && (
                        <div className={`mb-3 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${meetsTarget
                          ? 'bg-emerald-50 border border-emerald-200 text-emerald-700'
                          : 'bg-rose-50 border border-rose-200 text-rose-700'
                          }`}>
                          <Target className="w-4 h-4" />
                          <span>🎯 Target ({priorityLabel}): {targetScore}{targetScore < selectedThreshold ? ` (capped from ${selectedThreshold})` : ''}</span>
                          <span className="ml-auto text-xs font-bold">
                            {meetsTarget ? '✓ PASS' : '✗ BELOW TARGET'}
                          </span>
                        </div>
                      )}
                      {!gradingConfig.strict && (
                        <div className="mb-3 flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium bg-gray-50 border border-gray-200 text-gray-500">
                          <Target className="w-4 h-4" />
                          <span>Target: Admin Discretion</span>
                        </div>
                      )}

                      {/* Slider Track */}
                      <div className="relative">
                        <input
                          type="range"
                          min="0"
                          max={scoreLimit}
                          value={score}
                          onChange={(e) => setScore(Math.min(parseInt(e.target.value), scoreLimit))}
                          className="w-full h-3 bg-gray-200 rounded-full appearance-none cursor-pointer
                    [&::-webkit-slider-thumb]:appearance-none
                    [&::-webkit-slider-thumb]:w-6
                    [&::-webkit-slider-thumb]:h-6
                    [&::-webkit-slider-thumb]:rounded-full
                    [&::-webkit-slider-thumb]:bg-white
                    [&::-webkit-slider-thumb]:border-2
                    [&::-webkit-slider-thumb]:border-gray-300
                    [&::-webkit-slider-thumb]:shadow-md
                    [&::-webkit-slider-thumb]:cursor-pointer"
                        />
                        <div
                          className={`absolute top-0 left-0 h-3 rounded-full pointer-events-none ${getScoreBgColor(score)}`}
                          style={{ width: `${(score / scoreLimit) * 100}%` }}
                        />
                      </div>

                      {/* FIX: Use absolute positioning for labels to align with slider values */}
                      <div className="relative w-full h-6 mt-1">
                        {[0, Math.round(scoreLimit * 0.25), Math.round(scoreLimit * 0.5), Math.round(scoreLimit * 0.7), Math.round(scoreLimit * 0.9), scoreLimit].map((mark, idx) => (
                          <div
                            key={idx}
                            className="absolute text-xs text-gray-500 font-medium"
                            style={{
                              left: `${(mark / scoreLimit) * 100}%`,
                              transform: 'translateX(-50%)'
                            }}
                          >
                            {mark}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* VERDICT SECTION: Appears when score results in "Not Achieved" */}
                  {willFail && (
                    <div className="bg-rose-50 border border-rose-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-center gap-2">
                        <Gavel className="w-5 h-5 text-rose-600" />
                        <h4 className="font-bold text-rose-800 text-sm">Admin Verdict — Score Below Target</h4>
                      </div>
                      <p className="text-sm text-rose-700">
                        This score ({score}) is below the {priorityLabel} target ({targetScore}). Choose what happens next:
                      </p>
                      <div className="space-y-2">
                        {/* Option 1: Revision */}
                        <label
                          className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${verdict === 'revision'
                            ? 'border-amber-400 bg-amber-50 shadow-sm'
                            : 'border-gray-200 bg-white hover:border-amber-200'
                            }`}
                        >
                          <input
                            type="radio"
                            name="verdict"
                            value="revision"
                            checked={verdict === 'revision'}
                            onChange={() => { setVerdict('revision'); setDuplicateWarning(null); }}
                            className="mt-1 accent-amber-500"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <RotateCcw className="w-4 h-4 text-amber-600" />
                              <span className="font-semibold text-gray-800 text-sm">Request Revision (Unlock)</span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">Return to staff for re-work. Status → "On Progress", score cleared.</p>
                            {/* Grace Period Input — only when revision is selected */}
                            {verdict === 'revision' && (
                              <div className="mt-2 flex items-center gap-2 bg-amber-100/60 rounded-lg px-3 py-2">
                                <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
                                <span className="text-xs text-amber-800 font-medium whitespace-nowrap">Grace Period:</span>
                                <input
                                  type="number"
                                  min="1"
                                  max="14"
                                  value={revisionDays}
                                  onChange={(e) => setRevisionDays(Math.max(1, Math.min(14, parseInt(e.target.value) || 1)))}
                                  className="w-14 px-2 py-0.5 text-sm text-center border border-amber-300 rounded-md bg-white focus:ring-2 focus:ring-amber-400 focus:border-amber-400"
                                />
                                <span className="text-xs text-amber-700">day{revisionDays !== 1 ? 's' : ''} to edit</span>
                              </div>
                            )}
                          </div>
                        </label>
                        {/* Option 2: Force Carry Over */}
                        <label
                          className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${verdict === 'carry_over'
                            ? 'border-blue-400 bg-blue-50 shadow-sm'
                            : 'border-gray-200 bg-white hover:border-blue-200'
                            }`}
                        >
                          <input
                            type="radio"
                            name="verdict"
                            value="carry_over"
                            checked={verdict === 'carry_over'}
                            onChange={async () => {
                              setVerdict('carry_over');
                              setDuplicateWarning(null);
                              if (plan) {
                                setCheckingDuplicate(true);
                                try {
                                  const { nextMonth, nextYear } = getNextMonthYear(plan.month, plan.year);
                                  if (nextMonth) {
                                    const result = await checkCarryOverDuplicate(plan, nextMonth, nextYear);
                                    if (result.hasDuplicate) {
                                      setDuplicateWarning(result);
                                    }
                                  }
                                } catch (err) {
                                  console.warn('[GradeModal] Duplicate check failed:', err);
                                } finally {
                                  setCheckingDuplicate(false);
                                }
                              }
                            }}
                            className="mt-1 accent-blue-500"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <CircleArrowRight className="w-4 h-4 text-blue-600" />
                              <span className="font-semibold text-gray-800 text-sm">Force Carry Over (Next Month)</span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">Fail this plan and auto-create a penalized copy for next month.</p>
                          </div>
                        </label>
                {/* Carry-over duplicate warning */}
                {verdict === 'carry_over' && checkingDuplicate && (
                  <div className="flex items-center gap-2 text-sm text-gray-500 ml-6 mt-1">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memeriksa duplikat...</span>
                  </div>
                )}
                {verdict === 'carry_over' && duplicateWarning && !checkingDuplicate && (
                  <div className="ml-6 mt-1 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                      <div className="text-sm text-amber-800">
                        <p className="font-medium">Plan serupa sudah ada di bulan tujuan</p>
                        <p className="mt-0.5">
                          &quot;{duplicateWarning.duplicatePlan.action_plan}&quot;
                          <span className="ml-1 text-amber-600">
                            ({duplicateWarning.duplicatePlan.status})
                          </span>
                        </p>
                        <p className="mt-0.5 text-amber-600 text-xs">
                          Carry over akan membuat duplikat di bulan tersebut.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
                        {/* Option 3: Mark as Failed */}
                        <label
                          className={`flex items-start gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all ${verdict === 'failed'
                            ? 'border-rose-400 bg-rose-50 shadow-sm'
                            : 'border-gray-200 bg-white hover:border-rose-200'
                            }`}
                        >
                          <input
                            type="radio"
                            name="verdict"
                            value="failed"
                            checked={verdict === 'failed'}
                            onChange={() => { setVerdict('failed'); setDuplicateWarning(null); }}
                            className="mt-1 accent-rose-500"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <Ban className="w-4 h-4 text-rose-600" />
                              <span className="font-semibold text-gray-800 text-sm">Mark as Failed (Drop)</span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">Permanently close this plan as Not Achieved. No carry-over.</p>
                          </div>
                        </label>
                      </div>

                      {/* Reason for non-achievement: carry over and drop only */}
                      {(verdict === 'carry_over' || verdict === 'failed') && failureReasons.length > 0 && (
                        <div className="pt-1">
                          <label className="block text-xs font-semibold text-rose-800 mb-1">
                            Reason for Non-Achievement <span className="text-rose-500">*</span>
                          </label>
                          <p className="text-xs text-rose-700/80 mb-1.5">
                            The department reported this plan as achieved, so the reason it fell short comes from your review. Risk &amp; Bottleneck groups failures by this reason.
                          </p>
                          <select
                            value={failureCategory}
                            onChange={(e) => {
                              setFailureCategory(e.target.value);
                              if (e.target.value !== 'Other') setFailureOther('');
                              setShowReasonError(false);
                            }}
                            className={`w-full px-3 py-2 border rounded-lg bg-white text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 ${showReasonError && !failureCategory ? 'border-red-500 bg-red-50' : 'border-rose-300'}`}
                          >
                            <option value="">-- Select Reason --</option>
                            {failureReasons.map((reason) => (
                              <option key={reason.id} value={reason.label}>{reason.label}</option>
                            ))}
                          </select>
                          {failureCategory === 'Other' && (
                            <input
                              type="text"
                              value={failureOther}
                              onChange={(e) => { setFailureOther(e.target.value); setShowReasonError(false); }}
                              placeholder="Describe the reason..."
                              className={`mt-2 w-full px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-rose-400 focus:border-rose-400 ${showReasonError && failureOther.trim().length < 3 ? 'border-red-500 bg-red-50' : 'border-rose-300'}`}
                            />
                          )}
                          {showReasonError && !failureReasonComplete && (
                            <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {failureCategory === 'Other' ? 'Please describe the reason (at least 3 characters).' : 'Select the reason this plan was not achieved.'}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Feedback */}
                  <div>
                    <label className="block font-semibold text-gray-800 mb-2">
                      Performance Review Note
                      <span className="text-gray-500 font-normal text-sm ml-2">(Required for revision)</span>
                    </label>
                    <textarea
                      value={feedback}
                      onChange={handleFeedbackChange}
                      placeholder="Provide feedback on the submission quality, areas for improvement, or commendation..."
                      rows={3}
                      className={`w-full px-4 py-3 border rounded-lg focus:ring-2 text-sm resize-none transition-colors ${showError
                        ? 'border-red-500 focus:ring-red-500 focus:border-red-500 bg-red-50'
                        : 'border-gray-300 focus:ring-blue-500 focus:border-blue-500'
                        }`}
                    />
                    {showError && (
                      <p className="text-sm text-red-500 mt-1 flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Feedback is required when requesting a revision.
                      </p>
                    )}
                    {errorMessage && (
                      <p className="text-sm text-red-500 mt-2 p-2 bg-red-50 rounded-lg">
                        {errorMessage}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 3: STICKY FOOTER - Actions (Does NOT scroll) */}
              <div className="p-5 border-t border-gray-200 bg-gray-50 rounded-b-xl shrink-0 flex justify-end gap-3">
                <button
                  onClick={onClose}
                  disabled={loading}
                  className="px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors font-medium disabled:opacity-50"
                >
                  Cancel
                </button>

                {/* Revision button: hidden in strict mode when below target (verdict panel handles it) */}
                {!(gradingConfig.strict && strictNotAchieved) && (
                  <button
                    onClick={handleRequestRevisionClick}
                    disabled={loading}
                    className="px-4 py-2.5 border-2 border-amber-500 text-amber-700 rounded-lg hover:bg-amber-50 transition-colors font-medium flex items-center gap-2 disabled:opacity-50"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Request Revision
                  </button>
                )}

                {/* Primary action: changes based on strict mode + target + verdict */}
                {gradingConfig.strict && strictNotAchieved ? (
                  <button
                    onClick={handleApprove}
                    disabled={loading || !verdict}
                    className={`px-5 py-2.5 text-white rounded-lg transition-all font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${!verdict
                        ? 'bg-gray-400'
                        : verdict === 'revision'
                          ? 'bg-amber-600 hover:bg-amber-700'
                          : verdict === 'carry_over'
                            ? 'bg-blue-600 hover:bg-blue-700'
                            : 'bg-rose-600 hover:bg-rose-700'
                      }`}
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : !verdict ? (
                      <Gavel className="w-4 h-4" />
                    ) : (
                      <>
                        {verdict === 'revision' && <RotateCcw className="w-4 h-4" />}
                        {verdict === 'carry_over' && <CircleArrowRight className="w-4 h-4" />}
                        {verdict === 'failed' && <XCircle className="w-4 h-4" />}
                      </>
                    )}
                    {!verdict && 'Select a Verdict to Continue'}
                    {verdict === 'revision' && 'Confirm Revision Request'}
                    {verdict === 'carry_over' && `Carry Over & Fail (${score})`}
                    {verdict === 'failed' && `Mark Not Achieved (${score})`}
                  </button>
                ) : (
                  <button
                    onClick={handleApprove}
                    disabled={loading}
                    className={`px-5 py-2.5 text-white rounded-lg transition-colors font-medium flex items-center gap-2 disabled:opacity-50 ${isUpdateMode
                      ? 'bg-blue-600 hover:bg-blue-700'
                      : 'bg-green-600 hover:bg-green-700'
                      }`}
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4" />
                    )}
                    {isUpdateMode ? `Update Grade (${score})` : `Approve (${score})`}
                  </button>
                )}
              </div>
            </>
          );
        })()}
      </div>

      {/* Confirmation Modal for Rejection */}
      {showConfirmReject && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[10000] p-4">
          <div ref={rejectDialogRef} role="dialog" aria-modal="true" tabIndex={-1} className="outline-none bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center">
                <RotateCcw className="w-6 h-6 text-amber-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">Confirm Revision Request</h3>
                <p className="text-sm text-gray-500">This action will return the plan to staff</p>
              </div>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-4">
              <p className="text-amber-800 text-sm">
                Are you sure you want to return this plan to the staff for revision?
                The status will be reset to "On Progress" and the item will be unlocked for editing.
              </p>
            </div>

            <div className="bg-gray-50 rounded-lg p-3 mb-4">
              <p className="text-xs text-gray-500 mb-1">Your feedback:</p>
              <p className="text-sm text-gray-700 italic">"{feedback}"</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmReject(false)}
                disabled={loading}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                disabled={loading}
                className="flex-1 px-4 py-2.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                Confirm & Return
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Carry-over duplicate confirmation modal */}
      {showDuplicateConfirm && duplicateWarning && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/50">
          <div ref={duplicateDialogRef} role="dialog" aria-modal="true" tabIndex={-1} className="outline-none bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-amber-100 rounded-full shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-gray-900">
                  Duplikat Terdeteksi
                </h3>
                <p className="mt-2 text-sm text-gray-600">
                  Plan serupa sudah ada di bulan tujuan:
                </p>
                <div className="mt-2 p-2.5 bg-amber-50 border border-amber-200 rounded-lg">
                  <p className="text-sm font-medium text-amber-900">
                    &quot;{duplicateWarning.duplicatePlan.action_plan}&quot;
                  </p>
                  <p className="text-xs text-amber-700 mt-1">
                    Status: {duplicateWarning.duplicatePlan.status}
                  </p>
                </div>
                <p className="mt-3 text-sm text-gray-600">
                  Carry over akan membuat duplikat di bulan tersebut. Apakah Anda yakin?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-5">
              <button
                type="button"
                onClick={() => setShowDuplicateConfirm(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Batalkan
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowDuplicateConfirm(false);
                  duplicateConfirmedRef.current = true;
                  handleConfirmVerdict();
                }}
                className="px-4 py-2 text-sm font-medium text-white bg-amber-600 rounded-lg hover:bg-amber-700"
              >
                Tetap Carry Over
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Modal for Verdict (Not Achieved) */}
      {showConfirmVerdict && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[10000] p-4">
          <div ref={verdictDialogRef} role="dialog" aria-modal="true" tabIndex={-1} className="outline-none bg-white rounded-xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${verdict === 'revision' ? 'bg-amber-100' :
                verdict === 'carry_over' ? 'bg-blue-100' : 'bg-rose-100'
                }`}>
                {verdict === 'revision' && <RotateCcw className="w-6 h-6 text-amber-600" />}
                {verdict === 'carry_over' && <CircleArrowRight className="w-6 h-6 text-blue-600" />}
                {verdict === 'failed' && <Ban className="w-6 h-6 text-rose-600" />}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">Confirm Verdict</h3>
                <p className="text-sm text-gray-500">
                  {verdict === 'revision' && 'Return plan for revision'}
                  {verdict === 'carry_over' && 'Fail & carry over to next month'}
                  {verdict === 'failed' && 'Permanently close as failed'}
                </p>
              </div>
            </div>

            <div className={`rounded-lg p-4 mb-4 ${verdict === 'revision' ? 'bg-amber-50 border border-amber-200' :
              verdict === 'carry_over' ? 'bg-blue-50 border border-blue-200' :
                'bg-rose-50 border border-rose-200'
              }`}>
              <p className={`text-sm ${verdict === 'revision' ? 'text-amber-800' :
                verdict === 'carry_over' ? 'text-blue-800' :
                  'text-rose-800'
                }`}>
                {verdict === 'revision' && (
                  <>Score: <strong>{score}</strong>. The plan will be unlocked and returned to "On Progress" for the team to revise. The score will be cleared. <strong>A {revisionDays}-day editing grace period</strong> will be granted even if the deadline has passed.</>
                )}
                {verdict === 'carry_over' && (
                  <>Score: <strong>{score}</strong>. Plan will be marked "Not Achieved" and a penalized copy will be created for next month.</>
                )}
                {verdict === 'failed' && (
                  <>Score: <strong>{score}</strong>. Plan will be permanently closed as "Not Achieved". No carry-over will be created.</>
                )}
              </p>
            </div>

            {feedback.trim() && (
              <div className="bg-gray-50 rounded-lg p-3 mb-4">
                <p className="text-xs text-gray-500 mb-1">Your feedback:</p>
                <p className="text-sm text-gray-700 italic">"{feedback}"</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setShowConfirmVerdict(false)}
                disabled={loading}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
              >
                Go Back
              </button>
              <button
                onClick={handleConfirmVerdict}
                disabled={loading}
                className={`flex-1 px-4 py-2.5 text-white rounded-lg transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50 ${verdict === 'revision' ? 'bg-amber-600 hover:bg-amber-700' :
                  verdict === 'carry_over' ? 'bg-blue-600 hover:bg-blue-700' :
                    'bg-rose-600 hover:bg-rose-700'
                  }`}
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    {verdict === 'revision' && <RotateCcw className="w-4 h-4" />}
                    {verdict === 'carry_over' && <CircleArrowRight className="w-4 h-4" />}
                    {verdict === 'failed' && <Ban className="w-4 h-4" />}
                  </>
                )}
                {verdict === 'revision' && 'Confirm Revision'}
                {verdict === 'carry_over' && 'Confirm Carry Over'}
                {verdict === 'failed' && 'Confirm Failure'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
