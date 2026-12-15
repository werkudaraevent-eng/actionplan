import { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    ShieldAlert, AlertTriangle, Loader2, PartyPopper, Building2,
    CheckCircle2, XCircle, Megaphone, Eye, User, Clock, ArrowRight,
    CheckCircle, RefreshCw, MessageSquare, Search,
    Target, Crosshair, ClipboardCheck, Star,
    Unlock, Timer, ShieldOff, Lock, Calendar, FileStack,
    ChevronDown, ChevronUp, Users, AlertCircle, Inbox, X,
    Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDepartments } from '../hooks/useDepartments';
import { useActionPlans } from '../hooks/useActionPlans';
import { useCompanyContext } from '../context/CompanyContext';
import { supabase, withTimeout } from '../lib/supabase';
import { usePicProfiles } from '../hooks/usePicProfiles';
import { getPicDisplayName } from '../utils/picUtils';
import { useToast } from '../components/common/Toast';
import ViewDetailModal from '../components/action-plan/ViewDetailModal';
import ResolutionModal from '../components/action-plan/ResolutionModal';
import GradeActionPlanModal from '../components/action-plan/GradeActionPlanModal';

// Priority config for badge styling
const PRIORITY_CONFIG = {
    UH: { label: 'Ultra High', bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200', dot: 'bg-red-500' },
    H: { label: 'High', bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200', dot: 'bg-orange-500' },
    M: { label: 'Medium', bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200', dot: 'bg-blue-500' },
    L: { label: 'Low', bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200', dot: 'bg-green-500' },
};

function getPriorityCode(category) {
    return (category || '').toUpperCase().split(/[\s(]/)[0] || '?';
}

function getPriorityStyle(code) {
    return PRIORITY_CONFIG[code] || { label: code, bg: 'bg-gray-100', text: 'text-gray-600', border: 'border-gray-200', dot: 'bg-gray-400' };
}

function timeAgo(dateStr) {
    if (!dateStr) return '';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
}

// ─── Unlock/Approval Helpers (merged from ApprovalInbox) ───
function formatRelativeTime(dateString) {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
}

function formatDatetimeLocal(date) {
    const d = new Date(date);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatExpiryDisplay(isoOrLocal) {
    if (!isoOrLocal) return '';
    const d = new Date(isoOrLocal);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric',
        hour: 'numeric', minute: '2-digit', hour12: true
    });
}

function formatTimeRemaining(expiryDate) {
    if (!expiryDate) return 'No expiry';
    const now = new Date();
    const expiry = new Date(expiryDate);
    const diffMs = expiry - now;
    if (diffMs <= 0) return 'Expired';
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays > 0) return `${diffDays}d ${diffHours % 24}h remaining`;
    if (diffHours > 0) return `${diffHours}h ${diffMins % 60}m remaining`;
    return `${diffMins}m remaining`;
}


export default function ExecutiveActionCenter() {
    const { isAdmin, isExecutive, isHoldingAdmin, profile } = useAuth();
    const { activeCompanyId, loading: companyLoading } = useCompanyContext();
    const safeCompanyId = companyLoading || !activeCompanyId ? '__pending__' : activeCompanyId;
    const { departments } = useDepartments(activeCompanyId);
    const { plans, loading: plansLoading, updatePlan, updateStatus, gradePlan, refetch } = useActionPlans(null, safeCompanyId);
    const { toast } = useToast();

    const canSeeSystemTasks = isAdmin || isHoldingAdmin;

    // ─── URL-Driven State ───
    // All tabs and filters are synced to URL query params so state survives refresh.
    const [searchParams, setSearchParams] = useSearchParams();

    // Helper: merge new params into existing URL without wiping unrelated ones
    const setParam = useCallback((key, value, defaultValue) => {
        setSearchParams(prev => {
            const next = new URLSearchParams(prev);
            if (value === defaultValue || value === '' || value === undefined) {
                next.delete(key); // Clean URL: omit defaults
            } else {
                next.set(key, value);
            }
            return next;
        }, { replace: true });
    }, [setSearchParams]);

    // ── Active Tab (read from URL, fallback to 'needs_grading') ──
    const VALID_TABS = ['needs_grading', 'drop_requests', 'escalations', 'unlock_requests', 'active_unlocks'];
    const activeTab = VALID_TABS.includes(searchParams.get('tab')) ? searchParams.get('tab') : 'needs_grading';
    const setActiveTab = useCallback((tab) => setParam('tab', tab, 'needs_grading'), [setParam]);

    // ── Drop Request Filters ──
    const searchQuery = searchParams.get('q') || '';
    const setSearchQuery = useCallback((v) => setParam('q', v, ''), [setParam]);
    const selectedDept = searchParams.get('dept') || 'All';
    const setSelectedDept = useCallback((v) => setParam('dept', v, 'All'), [setParam]);
    const selectedMonth = searchParams.get('month') || 'All';
    const setSelectedMonth = useCallback((v) => setParam('month', v, 'All'), [setParam]);
    const selectedPriority = searchParams.get('priority') || 'All';
    const setSelectedPriority = useCallback((v) => setParam('priority', v, 'All'), [setParam]);

    // ── Grading Filters ──
    const gradingDeptFilter = searchParams.get('gradeDept') || 'all';
    const setGradingDeptFilter = useCallback((v) => setParam('gradeDept', v, 'all'), [setParam]);
    const gradingSearch = searchParams.get('gradeQ') || '';
    const setGradingSearch = useCallback((v) => setParam('gradeQ', v, ''), [setParam]);
    const gradingMonthFilter = searchParams.get('gradeMonth') || 'all';
    const setGradingMonthFilter = useCallback((v) => setParam('gradeMonth', v, 'all'), [setParam]);
    const gradingPriorityFilter = searchParams.get('gradePriority') || 'all';
    const setGradingPriorityFilter = useCallback((v) => setParam('gradePriority', v, 'all'), [setParam]);

    // ── Escalation Department Filter ──
    const escalationDeptFilter = searchParams.get('escDept') || 'all';
    const setEscalationDeptFilter = useCallback((v) => setParam('escDept', v, 'all'), [setParam]);

    // ─── Drop Requests State ───
    const [dropRequests, setDropRequests] = useState([]);
    const [loadingDrops, setLoadingDrops] = useState(true);
    const [processingId, setProcessingId] = useState(null);
    const [rejectModal, setRejectModal] = useState({ isOpen: false, requestId: null, planTitle: '' });
    const [rejectReason, setRejectReason] = useState('');

    // ─── Escalations UI State ───
    const [escalationUpdating, setEscalationUpdating] = useState(null);
    const [resolutionModal, setResolutionModal] = useState({ isOpen: false, item: null });
    const [viewPlan, setViewPlan] = useState(null);
    const [instructedPlanIds, setInstructedPlanIds] = useState(new Set());

    // ─── PIC Name Resolution ───
    // Batch-resolve UUID-based pic_ids from plans + drop requests into display names
    const allDisplayPlans = useMemo(() => [...plans, ...dropRequests], [plans, dropRequests]);
    const { profileMap } = usePicProfiles(allDisplayPlans);
    // ─── Grading UI State ───
    const [gradeModal, setGradeModal] = useState({ isOpen: false, plan: null });

    // ═══ SYSTEM TASKS STATE (merged from ApprovalInbox) ═══
    // ─── Unlock Requests State ───
    const [unlockRequests, setUnlockRequests] = useState([]);
    const [unlockLoading, setUnlockLoading] = useState(true);
    const [unlockProcessingKey, setUnlockProcessingKey] = useState(null);
    const [unlockExpandedKey, setUnlockExpandedKey] = useState(null);
    const [unlockRejectModalOpen, setUnlockRejectModalOpen] = useState(false);
    const [unlockRejectingGroup, setUnlockRejectingGroup] = useState(null);
    const [unlockRejectReason, setUnlockRejectReason] = useState('');
    const [durationModalOpen, setDurationModalOpen] = useState(false);
    const [approvingGroup, setApprovingGroup] = useState(null);
    const [customExpiryDate, setCustomExpiryDate] = useState('');

    // ─── Active Unlocks State ───
    const [activeUnlocks, setActiveUnlocks] = useState([]);
    const [activeUnlocksLoading, setActiveUnlocksLoading] = useState(true);
    const [revokingId, setRevokingId] = useState(null);
    const [revokeConfirmOpen, setRevokeConfirmOpen] = useState(false);
    const [revokeTarget, setRevokeTarget] = useState(null);

    // ─── Fetch drop requests from action_plans directly ───
    const fetchDropRequests = useCallback(async () => {
        setLoadingDrops(true);
        try {
            const { data, error } = await withTimeout(
                supabase
                    .from('action_plans')
                    .select(`
                        id, action_plan, goal_strategy, category, department_code,
                        month, year, legacy_pic_text, pic_ids, support_pic_ids, status, gap_analysis, gap_category,
                        resolution_type, updated_at, submission_status,
                        carry_over_status, indicator, area_focus
                    `)
                    .eq('is_drop_pending', true)
                    .is('deleted_at', null)
                    .order('updated_at', { ascending: true }),
                8000
            );
            if (error) throw error;
            setDropRequests(data || []);
        } catch (err) {
            console.error('Failed to fetch drop requests:', err);
            toast({ title: 'Load Failed', description: 'Could not load drop requests.', variant: 'error' });
        } finally {
            setLoadingDrops(false);
        }
    }, []);

    useEffect(() => {
        fetchDropRequests();

        // Real-time subscription for action_plans table (is_drop_pending changes)
        const channel = supabase
            .channel('drop_requests_realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'action_plans' },
                () => fetchDropRequests()
            )
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [fetchDropRequests]);

    // ═══ SYSTEM TASKS FETCHERS (merged from ApprovalInbox) ═══
    const fetchUnlockRequests = useCallback(async () => {
        if (!canSeeSystemTasks || !activeCompanyId) return;
        try {
            setUnlockLoading(true);
            let query = supabase
                .from('action_plans')
                .select('id, department_code, year, month, goal_strategy, action_plan, unlock_status, unlock_reason, unlock_requested_at, unlock_requested_by')
                .eq('unlock_status', 'pending')
                .eq('company_id', activeCompanyId)
                .order('unlock_requested_at', { ascending: false });

            const { data, error } = await withTimeout(query, 10000);
            if (error) throw error;

            const requesterIds = [...new Set(data?.map(r => r.unlock_requested_by).filter(Boolean))];
            let profilesMap = {};
            if (requesterIds.length > 0) {
                const { data: profiles } = await supabase.from('profiles').select('id, full_name, email, department_code').in('id', requesterIds);
                profilesMap = (profiles || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
            }
            setUnlockRequests((data || []).map(req => ({ ...req, requester: profilesMap[req.unlock_requested_by] || null })));
        } catch (err) {
            console.error('Error fetching unlock requests:', err);
        } finally {
            setUnlockLoading(false);
        }
    }, [canSeeSystemTasks, activeCompanyId]);

    const fetchActiveUnlocks = useCallback(async () => {
        if (!canSeeSystemTasks || !activeCompanyId) return;
        try {
            setActiveUnlocksLoading(true);
            let query = supabase
                .from('action_plans')
                .select('id, department_code, year, month, goal_strategy, action_plan, unlock_status, unlock_reason, unlock_requested_by, approved_until, unlock_approved_at')
                .eq('unlock_status', 'approved')
                .eq('company_id', activeCompanyId)
                .not('approved_until', 'is', null)
                .gt('approved_until', new Date().toISOString())
                .order('approved_until', { ascending: true });

            const { data, error } = await withTimeout(query, 10000);
            if (error) throw error;

            const requesterIds = [...new Set(data?.map(r => r.unlock_requested_by).filter(Boolean))];
            let profilesMap = {};
            if (requesterIds.length > 0) {
                const { data: profiles } = await supabase.from('profiles').select('id, full_name, email, department_code').in('id', requesterIds);
                profilesMap = (profiles || []).reduce((acc, p) => { acc[p.id] = p; return acc; }, {});
            }
            setActiveUnlocks((data || []).map(item => ({ ...item, requester: profilesMap[item.unlock_requested_by] || null })));
        } catch (err) {
            console.error('Error fetching active unlocks:', err);
        } finally {
            setActiveUnlocksLoading(false);
        }
    }, [canSeeSystemTasks, activeCompanyId]);

    useEffect(() => {
        fetchUnlockRequests();
        fetchActiveUnlocks();

        // Realtime: listen for unlock status changes on action_plans
        if (!canSeeSystemTasks || !activeCompanyId) return;

        const channel = supabase
            .channel('action_center_unlock_realtime')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'action_plans' },
                () => {
                    fetchUnlockRequests();
                    fetchActiveUnlocks();
                }
            )
            .subscribe();

        return () => supabase.removeChannel(channel);
    }, [fetchUnlockRequests, fetchActiveUnlocks, canSeeSystemTasks, activeCompanyId]);

    // ─── Grading data ───
    const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    const needsGradingCount = useMemo(() => {
        return plans.filter(p =>
            p.submission_status === 'submitted' && p.quality_score == null
        ).length;
    }, [plans]);

    const needsGradingPlans = useMemo(() => {
        const search = gradingSearch.trim().toLowerCase();
        return plans
            .filter(p => {
                if (p.submission_status !== 'submitted' || p.quality_score != null) return false;
                if (gradingDeptFilter && gradingDeptFilter !== 'all') {
                    const filterCode = gradingDeptFilter.trim().toUpperCase();
                    const planCode = (p.department_code || '').trim().toUpperCase();
                    if (planCode !== filterCode) return false;
                }
                if (gradingMonthFilter && gradingMonthFilter !== 'all' && p.month !== gradingMonthFilter) return false;
                if (gradingPriorityFilter && gradingPriorityFilter !== 'all') {
                    if (getPriorityCode(p.category) !== gradingPriorityFilter) return false;
                }
                if (search) {
                    const picName = getPicDisplayName(p, profileMap) || '';
                    const haystack = [
                        p.action_plan, p.goal_strategy, p.indicator,
                        p.department_code, p.month, picName,
                    ].join(' ').toLowerCase();
                    if (!haystack.includes(search)) return false;
                }
                return true;
            })
            .sort((a, b) => {
                if (a.department_code !== b.department_code) {
                    return a.department_code.localeCompare(b.department_code);
                }
                return MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month);
            });
    }, [plans, gradingDeptFilter, gradingMonthFilter, gradingPriorityFilter, gradingSearch, profileMap]);

    // ─── Escalation data ───
    const escalationPlans = useMemo(() => {
        return plans
            .filter(p => {
                if (p.status !== 'Blocked' || p.attention_level !== 'Management_BOD') return false;
                if (escalationDeptFilter && escalationDeptFilter !== 'all') {
                    return (p.department_code || '').trim().toUpperCase() === escalationDeptFilter.trim().toUpperCase();
                }
                return true;
            })
            .sort((a, b) => {
                if (a.department_code !== b.department_code) return a.department_code.localeCompare(b.department_code);
                return MONTHS.indexOf(a.month) - MONTHS.indexOf(b.month);
            });
    }, [plans, escalationDeptFilter]);

    const escalationCount = useMemo(() => {
        return plans.filter(p => p.status === 'Blocked' && p.attention_level === 'Management_BOD').length;
    }, [plans]);

    // ─── Unlock grouping (merged from ApprovalInbox) ───
    const groupedUnlockRequests = useMemo(() => {
        const groups = {};
        unlockRequests.forEach(req => {
            const groupKey = `${req.department_code}-${req.month}-${req.year}-${req.unlock_requested_by}`;
            if (!groups[groupKey]) {
                groups[groupKey] = {
                    key: groupKey, department_code: req.department_code, month: req.month, year: req.year,
                    requester: req.requester, unlock_reason: req.unlock_reason,
                    unlock_requested_at: req.unlock_requested_at, items: []
                };
            }
            groups[groupKey].items.push(req);
            if (new Date(req.unlock_requested_at) < new Date(groups[groupKey].unlock_requested_at)) {
                groups[groupKey].unlock_requested_at = req.unlock_requested_at;
            }
        });
        return Object.values(groups).sort((a, b) => new Date(b.unlock_requested_at) - new Date(a.unlock_requested_at));
    }, [unlockRequests]);

    const groupedActiveUnlocks = useMemo(() => {
        const groups = {};
        activeUnlocks.forEach(item => {
            const groupKey = `${item.department_code}-${item.month}-${item.year}-${item.unlock_requested_by}`;
            if (!groups[groupKey]) {
                groups[groupKey] = {
                    key: groupKey, department_code: item.department_code, month: item.month, year: item.year,
                    requester: item.requester, unlock_reason: item.unlock_reason,
                    approved_until: item.approved_until, unlock_approved_at: item.unlock_approved_at, items: []
                };
            }
            groups[groupKey].items.push(item);
            if (new Date(item.approved_until) > new Date(groups[groupKey].approved_until)) {
                groups[groupKey].approved_until = item.approved_until;
            }
        });
        return Object.values(groups).sort((a, b) => new Date(a.approved_until) - new Date(b.approved_until));
    }, [activeUnlocks]);

    // Badge counts: use GROUPED counts (actionable batches) not raw item counts
    const pendingUnlockCount = groupedUnlockRequests.length;
    const activeUnlockCount = groupedActiveUnlocks.length;

    // Fetch instruction status for escalation cards
    useEffect(() => {
        if (escalationPlans.length === 0) { setInstructedPlanIds(new Set()); return; }
        const ids = escalationPlans.map(p => p.id);
        (async () => {
            try {
                const { data } = await withTimeout(
                    supabase
                        .from('progress_logs')
                        .select('action_plan_id, message')
                        .in('action_plan_id', ids)
                        .like('message', '%[MANAGEMENT INSTRUCTION]%'),
                    5000
                );
                if (data) setInstructedPlanIds(new Set(data.map(r => r.action_plan_id)));
            } catch { /* non-critical */ }
        })();
    }, [escalationPlans]);

    // ─── Drop Request Handlers (V2 — work with action_plan.id directly) ───
    const handleApprove = async (planId) => {
        setProcessingId(planId);
        try {
            const { error } = await supabase.rpc('approve_drop_request_v2', { p_plan_id: planId });
            if (error) throw error;
            toast({ title: 'Drop Approved', description: 'Plan marked as Not Achieved (score 0).', variant: 'success' });
            fetchDropRequests();
            refetch(); // Refresh plans data
        } catch (err) {
            console.error('Approve failed:', err);
            toast({ title: 'Approval Failed', description: err.message || 'Could not approve drop request.', variant: 'error' });
        } finally {
            setProcessingId(null);
        }
    };

    const handleReject = async () => {
        if (!rejectModal.requestId) return;
        setProcessingId(rejectModal.requestId);
        try {
            const { error } = await supabase.rpc('reject_drop_request_v2', {
                p_plan_id: rejectModal.requestId,
                p_rejection_reason: rejectReason.trim() || null,
            });
            if (error) throw error;
            toast({ title: 'Drop Rejected', description: 'Plan returned to Open. The team must carry it over.', variant: 'success' });
            setRejectModal({ isOpen: false, requestId: null, planTitle: '' });
            setRejectReason('');
            fetchDropRequests();
            refetch();
        } catch (err) {
            console.error('Reject failed:', err);
            toast({ title: 'Rejection Failed', description: err.message || 'Could not reject drop request.', variant: 'error' });
        } finally {
            setProcessingId(null);
        }
    };

    // ─── Escalation Handlers ───
    const handleMarkResolved = (item) => setResolutionModal({ isOpen: true, item });

    const handleConfirmResolution = async (itemId, payload) => {
        setEscalationUpdating(itemId);
        try {
            await updatePlan(itemId, payload, null, true);
            toast({ title: 'Escalation Resolved', description: 'Item returned to progress.', variant: 'success' });
            setResolutionModal({ isOpen: false, item: null });
        } catch (err) {
            console.error('Resolution failed:', err);
            toast({ title: 'Update Failed', description: 'Failed to resolve escalation.', variant: 'error' });
        } finally {
            setEscalationUpdating(null);
        }
    };

    const handleCloseAsFailed = async (item) => {
        setEscalationUpdating(item.id);
        try {
            await updateStatus(item.id, 'Not Achieved');
            toast({ title: 'Escalation Closed', description: 'Marked as Not Achieved.', variant: 'success' });
        } catch (err) {
            console.error('Close failed:', err);
            toast({ title: 'Update Failed', description: 'Failed to close escalation.', variant: 'error' });
        } finally {
            setEscalationUpdating(null);
        }
    };

    // ─── Grading Handlers ───
    const handleOpenGradeModal = (item) => {
        setGradeModal({ isOpen: true, plan: item });
    };

    // The grade modal sends every outcome through onGrade, so the toast has to say which one happened
    const gradeToast = (gradeData) => {
        if (gradeData.submission_status === 'draft' || gradeData._verdict === 'revision') {
            return { title: 'Revision Requested', description: 'The plan has been returned to the team for revision.' };
        }
        if (gradeData._verdict === 'carry_over') {
            return { title: 'Plan Carried Over', description: 'Graded Not Achieved and carried over to the next month.' };
        }
        if (gradeData._verdict === 'failed') {
            return { title: 'Plan Dropped', description: 'Graded Not Achieved and dropped.' };
        }
        return { title: 'Grading Complete', description: 'Verification score has been recorded.' };
    };

    const handleGrade = async (planId, gradeData) => {
        try {
            await gradePlan(planId, gradeData);
            setGradeModal({ isOpen: false, plan: null });
            toast({ ...gradeToast(gradeData), variant: 'success' });
        } catch (error) {
            console.error('Grade failed:', error);
            if (error.code === 'ITEM_RECALLED') {
                throw new Error('This item has been RECALLED by the department. Please refresh and try again.');
            }
            throw error;
        }
    };

    const pendingDropCount = dropRequests.length;

    // ═══ SYSTEM TASKS HANDLERS (merged from ApprovalInbox) ═══
    const openDurationModal = (group) => {
        setApprovingGroup(group);
        setCustomExpiryDate(formatDatetimeLocal(new Date(Date.now() + 24 * 60 * 60 * 1000)));
        setDurationModalOpen(true);
    };

    const setPresetDuration = (hours) => {
        setCustomExpiryDate(formatDatetimeLocal(new Date(Date.now() + hours * 60 * 60 * 1000)));
    };

    const handleConfirmApprove = async () => {
        if (!approvingGroup) return;
        setUnlockProcessingKey(approvingGroup.key);
        try {
            const expiryISO = new Date(customExpiryDate).toISOString();
            const planIds = approvingGroup.items.map(item => item.id);
            const results = await Promise.all(
                planIds.map(planId => withTimeout(supabase.rpc('process_unlock_request', {
                    p_plan_id: planId, p_action: 'APPROVE', p_admin_id: profile.id, p_expiry_date: expiryISO,
                }), 10000))
            );
            const failed = results.filter(r => r.error);
            if (failed.length > 0) throw failed[0].error;
            setUnlockRequests(prev => prev.filter(r => !planIds.includes(r.id)));
            toast({ title: 'Batch Approved', description: `${planIds.length} item(s) unlocked until ${formatExpiryDisplay(expiryISO)}.`, variant: 'success' });
            setDurationModalOpen(false);
            setApprovingGroup(null);
            fetchActiveUnlocks();
        } catch (err) {
            toast({ title: 'Error', description: err.message || 'Failed to approve', variant: 'error' });
        } finally {
            setUnlockProcessingKey(null);
        }
    };

    const openUnlockRejectModal = (group) => {
        setUnlockRejectingGroup(group);
        setUnlockRejectReason('');
        setUnlockRejectModalOpen(true);
    };

    const handleUnlockBatchReject = async () => {
        if (!unlockRejectingGroup) return;
        setUnlockProcessingKey(unlockRejectingGroup.key);
        try {
            const planIds = unlockRejectingGroup.items.map(item => item.id);
            const results = await Promise.all(
                planIds.map(planId => withTimeout(supabase.rpc('process_unlock_request', {
                    p_plan_id: planId, p_action: 'REJECT', p_admin_id: profile.id, p_rejection_reason: unlockRejectReason || null,
                }), 10000))
            );
            const failed = results.filter(r => r.error);
            if (failed.length > 0) throw failed[0].error;
            setUnlockRequests(prev => prev.filter(r => !planIds.includes(r.id)));
            toast({ title: 'Batch Rejected', description: `${planIds.length} item(s) rejected.`, variant: 'default' });
            setUnlockRejectModalOpen(false);
            setUnlockRejectingGroup(null);
        } catch (err) {
            toast({ title: 'Error', description: err.message || 'Failed to reject', variant: 'error' });
        } finally {
            setUnlockProcessingKey(null);
        }
    };

    const openRevokeConfirm = (group) => {
        setRevokeTarget(group);
        setRevokeConfirmOpen(true);
    };

    const handleRevoke = async () => {
        if (!revokeTarget) return;
        const planIds = revokeTarget.items.map(item => item.id);
        setRevokingId(revokeTarget.key);
        try {
            const results = await Promise.all(
                planIds.map(planId => withTimeout(supabase.rpc('revoke_unlock_access', {
                    p_plan_id: planId, p_admin_id: profile.id,
                }), 10000))
            );
            const failed = results.filter(r => r.error);
            if (failed.length > 0) throw failed[0].error;
            setActiveUnlocks(prev => prev.filter(item => !planIds.includes(item.id)));
            toast({ title: 'Access Revoked', description: `${planIds.length} item(s) re-locked.`, variant: 'success' });
            setRevokeConfirmOpen(false);
            setRevokeTarget(null);
        } catch (err) {
            toast({ title: 'Error', description: err.message || 'Failed to revoke', variant: 'error' });
        } finally {
            setRevokingId(null);
        }
    };

    // ─── Filtered Drop Requests ───
    const filteredDropRequests = useMemo(() => {
        return dropRequests.filter(plan => {
            const q = searchQuery.toLowerCase();
            const matchesSearch = !q
                || (plan.action_plan || '').toLowerCase().includes(q)
                || (getPicDisplayName(plan, profileMap) || '').toLowerCase().includes(q)
                || (plan.gap_analysis || '').toLowerCase().includes(q)
                || (plan.goal_strategy || '').toLowerCase().includes(q);
            const matchesDept = selectedDept === 'All' || plan.department_code === selectedDept;
            const matchesMonth = selectedMonth === 'All' || plan.month === selectedMonth;
            const matchesPriority = selectedPriority === 'All' || getPriorityCode(plan.category) === selectedPriority;
            return matchesSearch && matchesDept && matchesMonth && matchesPriority;
        });
    }, [dropRequests, searchQuery, selectedDept, selectedMonth, selectedPriority]);
    const hasActiveFilters = searchQuery || selectedDept !== 'All' || selectedMonth !== 'All' || selectedPriority !== 'All';

    // ─── Summary counts for header ───
    const totalActionItems = pendingDropCount + needsGradingCount + escalationCount + (canSeeSystemTasks ? pendingUnlockCount : 0);

    return (
        <div className="flex-1 bg-gray-50 min-h-full">
            {/* ─── Header ─── */}
            <div className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
                <div className="px-6 py-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center shadow-lg">
                                <ShieldAlert className="w-5 h-5 text-white" />
                            </div>
                            <div>
                                <h1 className="text-xl font-bold text-gray-900">Action Center</h1>
                                <p className="text-sm text-gray-500">
                                    {totalActionItems > 0
                                        ? `${totalActionItems} item${totalActionItems !== 1 ? 's' : ''} requiring attention`
                                        : 'All clear — no pending items'}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={() => { fetchDropRequests(); refetch(); if (canSeeSystemTasks) { fetchUnlockRequests(); fetchActiveUnlocks(); } }}
                            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            <RefreshCw className="w-4 h-4" />
                            Refresh
                        </button>
                    </div>

                    {/* Tab Bar — 3 tabs */}
                    <div className="flex items-center gap-1 mt-4 bg-gray-100 p-1 rounded-lg w-fit">
                        {/* Needs Grading Tab — hidden for executives (they don't grade) */}
                        {!isExecutive && (
                            <button
                                onClick={() => setActiveTab('needs_grading')}
                                className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'needs_grading'
                                    ? 'bg-white shadow text-purple-700'
                                    : 'text-gray-500 hover:text-gray-700'
                                    }`}
                            >
                                <ClipboardCheck className="w-4 h-4" />
                                Needs Grading
                                {needsGradingCount > 0 && (
                                    <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[20px] text-center ${activeTab === 'needs_grading' ? 'bg-purple-100 text-purple-700' : 'bg-orange-500 text-white'
                                        }`}>
                                        {needsGradingCount}
                                    </span>
                                )}
                            </button>
                        )}
                        <button
                            onClick={() => setActiveTab('drop_requests')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'drop_requests'
                                ? 'bg-white shadow text-rose-700'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            <ShieldAlert className="w-4 h-4" />
                            Drop Requests
                            {pendingDropCount > 0 && (
                                <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[20px] text-center ${activeTab === 'drop_requests' ? 'bg-rose-100 text-rose-700' : 'bg-red-600 text-white'
                                    }`}>
                                    {pendingDropCount}
                                </span>
                            )}
                        </button>
                        <button
                            onClick={() => setActiveTab('escalations')}
                            className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'escalations'
                                ? 'bg-white shadow text-amber-700'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            <AlertTriangle className="w-4 h-4" />
                            Escalations
                            {escalationCount > 0 && (
                                <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[20px] text-center ${activeTab === 'escalations' ? 'bg-amber-100 text-amber-700' : 'bg-red-600 text-white'
                                    }`}>
                                    {escalationCount}
                                </span>
                            )}
                        </button>

                        {/* ─── System Tasks (Admin/Holding Admin only) ─── */}
                        {canSeeSystemTasks && (
                            <>
                                <div className="w-px h-6 bg-gray-300 mx-1" />
                                <button
                                    onClick={() => setActiveTab('unlock_requests')}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'unlock_requests'
                                        ? 'bg-white shadow text-blue-800'
                                        : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <Lock className="w-4 h-4" />
                                    Unlock Requests
                                    {pendingUnlockCount > 0 && (
                                        <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[20px] text-center ${activeTab === 'unlock_requests' ? 'bg-blue-100 text-blue-800' : 'bg-red-600 text-white'
                                            }`}>
                                            {pendingUnlockCount}
                                        </span>
                                    )}
                                </button>
                                <button
                                    onClick={() => setActiveTab('active_unlocks')}
                                    className={`flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'active_unlocks'
                                        ? 'bg-white shadow text-emerald-700'
                                        : 'text-gray-500 hover:text-gray-700'
                                        }`}
                                >
                                    <Unlock className="w-4 h-4" />
                                    Active Unlocks
                                    {activeUnlockCount > 0 && (
                                        <span className={`px-1.5 py-0.5 rounded-full text-xs font-bold min-w-[20px] text-center ${activeTab === 'active_unlocks' ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-500 text-white'
                                            }`}>
                                            {activeUnlockCount}
                                        </span>
                                    )}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {/* ─── Content ─── */}
            <main className="px-6 py-5 w-full space-y-5">

                {/* ═══ NEEDS GRADING TAB ═══ */}
                {activeTab === 'needs_grading' && (
                    <>
                        {/* Filter toolbar for grading */}
                        {needsGradingCount > 0 && (
                            <div className="flex items-center gap-2 flex-wrap">
                                <div className="relative flex-1 min-w-[220px] max-w-sm">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                    <input
                                        type="text"
                                        value={gradingSearch}
                                        onChange={(e) => setGradingSearch(e.target.value)}
                                        placeholder="Search plan, goal, PIC..."
                                        className="w-full pl-9 pr-3 py-1.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-200"
                                    />
                                </div>
                                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-blue-600">
                                    <Building2 className="w-4 h-4 text-purple-500" />
                                    <select
                                        value={gradingDeptFilter}
                                        onChange={(e) => setGradingDeptFilter(e.target.value)}
                                        aria-label="Filter by department"
                                        className="bg-transparent text-sm text-gray-700 focus:outline-none cursor-pointer"
                                    >
                                        <option value="all">All Depts</option>
                                        {departments.map((dept) => (
                                            <option key={dept.code} value={dept.code}>{dept.code}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-blue-600">
                                    <Calendar className="w-4 h-4 text-purple-500" />
                                    <select
                                        value={gradingMonthFilter}
                                        onChange={(e) => setGradingMonthFilter(e.target.value)}
                                        aria-label="Filter by month"
                                        className="bg-transparent text-sm text-gray-700 focus:outline-none cursor-pointer"
                                    >
                                        <option value="all">All Months</option>
                                        {MONTHS.map((m) => (
                                            <option key={m} value={m}>{m}</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-blue-600">
                                    <Star className="w-4 h-4 text-purple-500" />
                                    <select
                                        value={gradingPriorityFilter}
                                        onChange={(e) => setGradingPriorityFilter(e.target.value)}
                                        aria-label="Filter by priority"
                                        className="bg-transparent text-sm text-gray-700 focus:outline-none cursor-pointer"
                                    >
                                        <option value="all">All Priority</option>
                                        {Object.entries(PRIORITY_CONFIG).map(([code, cfg]) => (
                                            <option key={code} value={code}>{cfg.label}</option>
                                        ))}
                                    </select>
                                </div>
                                <span className="text-sm text-gray-500">
                                    {needsGradingPlans.length} plan{needsGradingPlans.length !== 1 ? 's' : ''}
                                </span>
                            </div>
                        )}

                        {plansLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                                <span className="ml-2 text-gray-500">Loading plans...</span>
                            </div>
                        ) : needsGradingCount === 0 ? (
                            <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
                                <div className="flex flex-col items-center gap-3">
                                    <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center">
                                        <PartyPopper className="w-7 h-7 text-emerald-500" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-gray-800">All Caught Up!</h3>
                                    <p className="text-sm text-gray-500 max-w-sm">No pending items to grade. All submitted plans have been reviewed.</p>
                                </div>
                            </div>
                        ) : needsGradingPlans.length === 0 ? (
                            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                                <p className="text-sm text-gray-500">No plans match current filters.</p>
                            </div>
                        ) : (
                            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="bg-gray-50 text-xs uppercase tracking-wider text-gray-500 border-b border-gray-200">
                                            <tr>
                                                <th className="px-4 py-3 font-bold">Action Plan</th>
                                                <th className="px-3 py-3 font-bold">Dept</th>
                                                <th className="px-3 py-3 font-bold">Priority</th>
                                                <th className="px-3 py-3 font-bold">Period</th>
                                                <th className="px-3 py-3 font-bold">Status</th>
                                                <th className="px-3 py-3 font-bold">PIC</th>
                                                <th className="px-3 py-3 font-bold text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {needsGradingPlans.map((item) => {
                                                const priorityCode = getPriorityCode(item?.category);
                                                const pStyle = getPriorityStyle(priorityCode);
                                                const statusBadge = item.status || 'Open';
                                                const picName = getPicDisplayName(item, profileMap);

                                                return (
                                                    <tr key={item.id} className="hover:bg-gray-50/60 transition-colors align-top">
                                                        <td className="px-4 py-3 max-w-[360px]">
                                                            <p className="text-[13px] font-semibold text-gray-900 truncate" title={item.action_plan || 'Untitled Plan'}>
                                                                {item.action_plan || 'Untitled Plan'}
                                                            </p>
                                                            {item.goal_strategy && (
                                                                <p className="text-xs text-gray-500 truncate mt-0.5" title={item.goal_strategy}>
                                                                    {item.goal_strategy}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3">
                                                            <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">
                                                                {item.department_code}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-3">
                                                            <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-xs font-bold tracking-wide ${pStyle.bg} ${pStyle.text}`}>
                                                                {priorityCode}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-3 text-xs text-gray-500 whitespace-nowrap">
                                                            {item.month} {item.year}
                                                        </td>
                                                        <td className="px-3 py-3">
                                                            <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${statusBadge === 'Achieved' ? 'bg-emerald-50 text-emerald-600'
                                                                : statusBadge === 'Not Achieved' ? 'bg-red-50 text-red-600'
                                                                    : statusBadge === 'On Progress' ? 'bg-blue-50 text-blue-600'
                                                                        : 'bg-gray-100 text-gray-500'
                                                                }`}>
                                                                {statusBadge}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 py-3">
                                                            <div className="flex items-center gap-2 min-w-[120px]">
                                                                <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-gray-500 text-xs font-bold flex-shrink-0">
                                                                    {(picName || 'U').charAt(0).toUpperCase()}
                                                                </div>
                                                                <span className="text-xs text-gray-500 truncate">{picName}</span>
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-3">
                                                            <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                                <button
                                                                    onClick={() => setViewPlan(item)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-gray-500 border border-gray-200 rounded-md text-xs font-medium hover:bg-gray-100 hover:text-gray-700 transition-colors"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5" />
                                                                    View
                                                                </button>
                                                                <button
                                                                    onClick={() => handleOpenGradeModal(item)}
                                                                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-700 text-white rounded-md text-xs font-medium hover:bg-slate-800 transition-colors"
                                                                >
                                                                    <Star className="w-3.5 h-3.5" />
                                                                    Grade
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* ═══ DROP REQUESTS TAB ═══ */}
                {activeTab === 'drop_requests' && (
                    <>
                        {/* Filter Toolbar */}
                        {!loadingDrops && dropRequests.length > 0 && (
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="relative flex-1 min-w-[220px] max-w-md">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                    <input
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        placeholder="Search plan, PIC, or justification..."
                                        className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-slate-500 focus:border-slate-500 outline-none transition-colors"
                                    />
                                </div>
                                <select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-slate-500 cursor-pointer">
                                    <option value="All">All Depts</option>
                                    {departments.map(d => <option key={d.code} value={d.code}>{d.code}</option>)}
                                </select>
                                <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-slate-500 cursor-pointer">
                                    <option value="All">All Months</option>
                                    {MONTHS.map(m => <option key={m} value={m}>{m}</option>)}
                                </select>
                                <select value={selectedPriority} onChange={(e) => setSelectedPriority(e.target.value)} className="px-3 py-2 text-sm border border-gray-200 rounded-lg bg-white focus:ring-2 focus:ring-slate-500 cursor-pointer">
                                    <option value="All">All Priorities</option>
                                    <option value="UH">Ultra High</option>
                                    <option value="H">High</option>
                                    <option value="M">Medium</option>
                                    <option value="L">Low</option>
                                </select>
                                {hasActiveFilters && (
                                    <button
                                        onClick={() => { setSearchQuery(''); setSelectedDept('All'); setSelectedMonth('All'); setSelectedPriority('All'); }}
                                        className="px-3 py-2 text-xs font-medium text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
                                    >
                                        Clear Filters
                                    </button>
                                )}
                            </div>
                        )}

                        {loadingDrops ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                                <span className="ml-2 text-gray-500">Loading drop requests...</span>
                            </div>
                        ) : dropRequests.length === 0 ? (
                            <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
                                <div className="flex flex-col items-center gap-3">
                                    <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center">
                                        <CheckCircle2 className="w-7 h-7 text-emerald-500" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-gray-800">All Clear</h3>
                                    <p className="text-sm text-gray-500 max-w-sm">No pending drop requests. All items have been reviewed.</p>
                                </div>
                            </div>
                        ) : filteredDropRequests.length === 0 ? (
                            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                                <div className="flex flex-col items-center gap-2">
                                    <Search className="w-8 h-8 text-gray-300" />
                                    <h3 className="text-base font-semibold text-gray-700">No Matching Requests</h3>
                                    <p className="text-sm text-gray-500">Try adjusting your search or filters.</p>
                                </div>
                            </div>
                        ) : (
                            <div className="grid gap-4">
                                {filteredDropRequests.map((plan) => {
                                    const priorityCode = getPriorityCode(plan?.category);
                                    const pStyle = getPriorityStyle(priorityCode);
                                    const isProcessing = processingId === plan.id;
                                    const justification = plan.gap_analysis || 'No justification provided';

                                    return (
                                        <div key={plan.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden hover:shadow-md transition-shadow">
                                            {/* A. Card Header — Identity */}
                                            <div className="px-5 py-4">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 mb-1.5">
                                                            <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold ${pStyle.bg} ${pStyle.text} flex-shrink-0`}>
                                                                {priorityCode}
                                                            </span>
                                                            <h3 className="text-base font-bold text-gray-900 truncate">{plan.action_plan || 'Untitled Plan'}</h3>
                                                        </div>
                                                        <div className="flex items-center gap-2 text-xs text-gray-500 flex-wrap">
                                                            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 font-medium border border-blue-100">{plan.department_code}</span>
                                                            <span className="text-gray-300">•</span>
                                                            <span className="font-medium text-gray-600">{plan.month} {plan.year}</span>
                                                            <span className="text-gray-300">•</span>
                                                            <span>PIC: <span className="font-semibold text-gray-700">{getPicDisplayName(plan, profileMap)}</span></span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* B. "The Mission" Section — Context */}
                                            <div className="mx-5 mb-3 bg-gray-50 rounded-lg p-4 border border-gray-100">
                                                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                                                    <Target className="w-3.5 h-3.5" />
                                                    The Mission
                                                </p>
                                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                                                    <div>
                                                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-0.5">Goal / Strategy</p>
                                                        <p className="text-sm text-gray-700">{plan.goal_strategy || '—'}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-0.5">Indicator / Target</p>
                                                        <p className="text-sm text-gray-700">{plan.indicator || '—'}</p>
                                                    </div>
                                                    {plan.area_focus && (
                                                        <div className="lg:col-span-2">
                                                            <p className="text-xs text-gray-500 uppercase tracking-wide mb-0.5">Area of Focus</p>
                                                            <p className="text-sm text-gray-700">{plan.area_focus}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* C. "The Problem" Section — Justification */}
                                            <div className="mx-5 mb-4 bg-red-50 rounded-lg p-4 border border-red-100">
                                                <p className="text-xs font-semibold text-red-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                                                    <Crosshair className="w-3.5 h-3.5" />
                                                    Reason for Dropping
                                                </p>
                                                {plan.gap_category && (
                                                    <div className="mb-2">
                                                        <p className="text-xs text-gray-500 uppercase tracking-wide mb-0.5">Reason for Non-Achievement</p>
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold bg-red-100 text-red-700">{plan.gap_category}</span>
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-1">Justification</p>
                                                    <p className="text-sm text-gray-800 whitespace-pre-wrap leading-relaxed">{justification}</p>
                                                </div>
                                            </div>

                                            {/* D. Action Footer */}
                                            <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-gray-50/50">
                                                <span className="text-xs text-gray-500 flex items-center gap-1">
                                                    <Clock className="w-3 h-3" />
                                                    Requested {timeAgo(plan.updated_at)}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => setRejectModal({ isOpen: true, requestId: plan.id, planTitle: plan?.action_plan || 'Untitled' })}
                                                        disabled={isProcessing}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-red-600 border border-red-200 bg-white rounded-lg hover:bg-red-50 transition-colors disabled:opacity-40"
                                                    >
                                                        <XCircle className="w-4 h-4" />
                                                        Reject
                                                    </button>
                                                    <button
                                                        onClick={() => handleApprove(plan.id)}
                                                        disabled={isProcessing}
                                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-white bg-gray-800 rounded-lg hover:bg-gray-900 transition-colors disabled:opacity-40 shadow-sm"
                                                    >
                                                        {isProcessing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                                                        Approve Drop
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}

                {/* ═══ ESCALATIONS TAB ═══ */}
                {activeTab === 'escalations' && (
                    <>
                        {/* Department filter */}
                        {escalationCount > 0 && (
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-1.5 focus-within:ring-2 focus-within:ring-blue-600">
                                    <Building2 className="w-4 h-4 text-amber-500" />
                                    <select
                                        value={escalationDeptFilter}
                                        onChange={(e) => setEscalationDeptFilter(e.target.value)}
                                        aria-label="Filter by department"
                                        className="bg-transparent text-sm text-gray-700 focus:outline-none cursor-pointer"
                                    >
                                        <option value="all">All Depts</option>
                                        {departments.map((dept) => (
                                            <option key={dept.code} value={dept.code}>{dept.code}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        )}

                        {plansLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                                <span className="ml-2 text-gray-500">Loading escalations...</span>
                            </div>
                        ) : escalationCount === 0 ? (
                            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-20 h-20 rounded-full bg-green-100 flex items-center justify-center">
                                        <PartyPopper className="w-10 h-10 text-green-600" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-semibold text-gray-800">No Escalations</h3>
                                        <p className="text-gray-500 mt-1">All teams are progressing smoothly. No blockers reported.</p>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                                        <AlertTriangle className="w-5 h-5 text-amber-600" />
                                    </div>
                                    <div>
                                        <h2 className="text-lg font-semibold text-gray-800">Management Escalations</h2>
                                        <p className="text-sm text-gray-500">{escalationPlans.length} item{escalationPlans.length !== 1 ? 's' : ''} requiring attention</p>
                                    </div>
                                </div>

                                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-100">
                                    {escalationPlans.map((item) => {
                                        const isInstructed = instructedPlanIds.has(item.id);
                                        const picName = getPicDisplayName(item, profileMap);
                                        return (
                                            <div
                                                key={item.id}
                                                className={`flex items-center gap-5 px-5 py-3.5 transition-colors group ${isInstructed ? 'bg-gray-50/50' : 'hover:bg-gray-50/60'}`}
                                            >
                                                {/* Primary: Plan Title + Blocker */}
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-[13.5px] font-semibold text-gray-900 truncate leading-snug">
                                                            {item.action_plan || 'Untitled Plan'}
                                                        </p>
                                                        {isInstructed ? (
                                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-600 flex-shrink-0">
                                                                <CheckCircle className="w-2.5 h-2.5" />
                                                                Instructed
                                                            </span>
                                                        ) : (
                                                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" title="Pending review" />
                                                        )}
                                                    </div>
                                                    {/* Row 2: Metadata + Blocker */}
                                                    <div className="flex items-center gap-1.5 mt-1.5">
                                                        <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-600">{item.department_code}</span>
                                                        <span className="px-1.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-500">{item.month}</span>
                                                        <span className="text-gray-300 text-xs">·</span>
                                                        <span className="text-xs text-amber-600 truncate max-w-[250px]" title={item.blocker_reason}>
                                                            <AlertTriangle className="w-3 h-3 inline-block mr-0.5 -mt-0.5" />
                                                            {item.blocker_reason || 'No reason provided'}
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Secondary: PIC (subdued) */}
                                                <div className="flex items-center gap-2 flex-shrink-0 min-w-[130px]">
                                                    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${isInstructed ? 'bg-gray-200 text-gray-500' : 'bg-gray-200 text-gray-500'}`}>
                                                        {(picName || 'U').charAt(0).toUpperCase()}
                                                    </div>
                                                    <span className="text-xs text-gray-500 truncate">{picName}</span>
                                                </div>

                                                {/* Actions */}
                                                <div className="flex items-center gap-1.5 flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                                                    {isExecutive ? (
                                                        isInstructed ? (
                                                            <button
                                                                onClick={() => setViewPlan(item)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-gray-500 border border-gray-200 rounded-md text-xs font-medium hover:bg-gray-100 hover:text-gray-700 transition-colors"
                                                            >
                                                                <Eye className="w-3.5 h-3.5" />
                                                                View Progress
                                                            </button>
                                                        ) : (
                                                            <button
                                                                onClick={() => setViewPlan(item)}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-700 text-white rounded-md text-xs font-medium hover:bg-slate-800 transition-colors"
                                                            >
                                                                <Megaphone className="w-3.5 h-3.5" />
                                                                Review & Instruct
                                                            </button>
                                                        )
                                                    ) : (
                                                        <>
                                                            <button
                                                                onClick={() => setViewPlan(item)}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-gray-500 border border-gray-200 rounded-md text-xs font-medium hover:bg-gray-100 transition-colors"
                                                            >
                                                                View
                                                            </button>
                                                            <button
                                                                onClick={() => handleMarkResolved(item)}
                                                                disabled={escalationUpdating === item.id}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md text-xs font-medium hover:bg-emerald-100 transition-colors disabled:opacity-50"
                                                            >
                                                                {escalationUpdating === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ArrowRight className="w-3.5 h-3.5" />}
                                                                Resolve
                                                            </button>
                                                            <button
                                                                onClick={() => handleCloseAsFailed(item)}
                                                                disabled={escalationUpdating === item.id}
                                                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-red-700 bg-red-50 border border-red-200 rounded-md text-xs font-medium hover:bg-red-100 transition-colors disabled:opacity-50"
                                                            >
                                                                {escalationUpdating === item.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                                                                Failed
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* ═══ UNLOCK REQUESTS TAB (Admin/Holding Admin only) ═══ */}
                {activeTab === 'unlock_requests' && canSeeSystemTasks && (
                    <>
                        {unlockLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                                <span className="ml-2 text-gray-500">Loading unlock requests...</span>
                            </div>
                        ) : groupedUnlockRequests.length === 0 ? (
                            <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center">
                                        <Check className="w-10 h-10 text-gray-500" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-semibold text-gray-800">All Caught Up</h3>
                                        <p className="text-gray-500 mt-1">No pending unlock requests.</p>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {groupedUnlockRequests.map((group) => (
                                    <div key={group.key} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
                                        <div className="p-5">
                                            <div className="flex items-start gap-4">
                                                <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                                                    <User className="w-6 h-6 text-white" />
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <span className="font-semibold text-gray-800 text-lg">{group.requester?.full_name || 'Unknown User'}</span>
                                                        <span className="text-xs px-2.5 py-1 bg-blue-100 text-blue-800 rounded-full font-medium">{group.department_code}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <Calendar className="w-5 h-5 text-amber-500" />
                                                        <h2 className="text-xl font-bold text-gray-900">Request Unlock: {group.month} {group.year}</h2>
                                                    </div>
                                                    <div className="flex items-center gap-4 mb-3">
                                                        <div className="flex items-center gap-2 px-3 py-1.5 bg-blue-50 rounded-lg">
                                                            <FileStack className="w-4 h-4 text-blue-600" />
                                                            <span className="text-sm font-semibold text-blue-700">{group.items.length} Item{group.items.length !== 1 ? 's' : ''}</span>
                                                        </div>
                                                        <div className="flex items-center gap-1 text-xs text-gray-500">
                                                            <Clock className="w-3.5 h-3.5" />
                                                            Requested {formatRelativeTime(group.unlock_requested_at)}
                                                        </div>
                                                    </div>
                                                    <div className="bg-gray-50 rounded-lg px-4 py-3 text-sm text-gray-700">
                                                        <span className="text-gray-500 font-medium mr-1">Reason:</span>
                                                        {group.unlock_reason || 'No reason provided'}
                                                    </div>
                                                </div>
                                                <div className="flex flex-col gap-2 flex-shrink-0">
                                                    <button onClick={() => openDurationModal(group)} disabled={unlockProcessingKey === group.key}
                                                        className="flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-500 text-white text-sm font-semibold rounded-lg hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm">
                                                        {unlockProcessingKey === group.key ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                                                        Approve Batch
                                                    </button>
                                                    <button onClick={() => openUnlockRejectModal(group)} disabled={unlockProcessingKey === group.key}
                                                        className="flex items-center justify-center gap-2 px-5 py-2.5 bg-red-500 text-white text-sm font-semibold rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm">
                                                        <X className="w-4 h-4" />
                                                        Reject Batch
                                                    </button>
                                                    <button onClick={() => setUnlockExpandedKey(unlockExpandedKey === group.key ? null : group.key)}
                                                        className="flex items-center justify-center gap-1 px-3 py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors text-sm">
                                                        {unlockExpandedKey === group.key ? (<><ChevronUp className="w-4 h-4" />Hide Items</>) : (<><ChevronDown className="w-4 h-4" />Show Items</>)}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                        {unlockExpandedKey === group.key && (
                                            <div className="border-t border-gray-100 bg-gray-50 px-5 py-4">
                                                <div className="flex items-center gap-2 mb-3">
                                                    <Users className="w-4 h-4 text-gray-500" />
                                                    <span className="text-sm font-medium text-gray-600">Items in this batch ({group.items.length})</span>
                                                </div>
                                                <div className="space-y-2 max-h-64 overflow-y-auto">
                                                    {group.items.map((item, idx) => (
                                                        <div key={item.id} className="flex items-start gap-3 p-3 bg-white rounded-lg border border-gray-200">
                                                            <span className="flex-shrink-0 w-6 h-6 bg-gray-100 rounded-full flex items-center justify-center text-xs font-medium text-gray-600">{idx + 1}</span>
                                                            <div className="flex-1 min-w-0">
                                                                <p className="text-sm font-medium text-gray-800 truncate" title={item.goal_strategy}>{item.goal_strategy || 'No goal specified'}</p>
                                                                <p className="text-xs text-gray-500 truncate mt-0.5" title={item.action_plan}>{item.action_plan || 'No action plan specified'}</p>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}

                {/* ═══ ACTIVE UNLOCKS TAB (Admin/Holding Admin only) ═══ */}
                {activeTab === 'active_unlocks' && canSeeSystemTasks && (
                    <>
                        {activeUnlocksLoading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
                                <span className="ml-2 text-gray-500">Loading active unlocks...</span>
                            </div>
                        ) : groupedActiveUnlocks.length === 0 ? (
                            <div className="bg-white rounded-xl border border-gray-200 p-16 text-center">
                                <div className="flex flex-col items-center gap-4">
                                    <div className="w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center">
                                        <Lock className="w-10 h-10 text-gray-500" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-semibold text-gray-800">No Active Unlocks</h3>
                                        <p className="text-gray-500 mt-1">All plans are currently locked or have expired.</p>
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {groupedActiveUnlocks.map((group) => {
                                    const timeRemaining = formatTimeRemaining(group.approved_until);
                                    const expiryDate = new Date(group.approved_until);
                                    const hoursLeft = (expiryDate - new Date()) / 3600000;
                                    const urgencyColor = hoursLeft < 2 ? 'red' : hoursLeft < 12 ? 'amber' : 'blue';

                                    return (
                                        <div key={group.key} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden hover:shadow-md transition-shadow">
                                            <div className="p-5">
                                                <div className="flex items-start gap-4">
                                                    <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0 shadow-sm">
                                                        <User className="w-6 h-6 text-white" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center gap-2 mb-2">
                                                            <span className="font-semibold text-gray-800 text-lg">{group.requester?.full_name || 'Unknown User'}</span>
                                                            <span className="text-xs px-2.5 py-1 bg-blue-100 text-blue-800 rounded-full font-medium">{group.department_code}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2 mb-3">
                                                            <Unlock className="w-5 h-5 text-blue-600" />
                                                            <h2 className="text-xl font-bold text-gray-900">{group.month} {group.year}</h2>
                                                            <span className="text-sm text-gray-500">•</span>
                                                            <span className="text-sm font-medium text-gray-600">{group.items.length} item{group.items.length !== 1 ? 's' : ''}</span>
                                                        </div>
                                                        <div className="flex items-center gap-3 mb-3">
                                                            <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg ${urgencyColor === 'red' ? 'bg-red-50 text-red-700' : urgencyColor === 'amber' ? 'bg-amber-50 text-amber-700' : 'bg-blue-50 text-blue-800'}`}>
                                                                <Timer className="w-4 h-4" />
                                                                <span className="text-sm font-semibold">{timeRemaining}</span>
                                                            </div>
                                                            <span className="text-xs text-gray-500">Expires {formatExpiryDisplay(group.approved_until)}</span>
                                                        </div>
                                                        {group.unlock_reason && (
                                                            <div className="bg-gray-50 rounded-lg px-4 py-3 text-sm text-gray-700">
                                                                <span className="text-gray-500 font-medium mr-1">Reason:</span>
                                                                {group.unlock_reason}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex flex-col gap-2 flex-shrink-0">
                                                        <button
                                                            onClick={() => openRevokeConfirm(group)}
                                                            disabled={revokingId === group.key}
                                                            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-red-500 text-white text-sm font-semibold rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
                                                        >
                                                            {revokingId === group.key ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldOff className="w-4 h-4" />}
                                                            Revoke Access
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </main>

            {/* ─── Reject Drop Modal ─── */}
            {rejectModal.isOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
                    <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
                        <div className="px-6 py-4 border-b border-gray-200">
                            <h3 className="text-base font-bold text-gray-800">Reject Drop Request</h3>
                            <p className="text-xs text-gray-500 mt-0.5">
                                This will force the team to carry over "<span className="font-medium">{rejectModal.planTitle}</span>".
                            </p>
                        </div>
                        <div className="px-6 py-4">
                            <label htmlFor="reject-reason" className="block text-sm font-medium text-gray-700 mb-1">
                                Reason for rejection <span className="text-gray-500">(optional)</span>
                            </label>
                            <textarea
                                id="reject-reason"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                                placeholder="Explain why this plan should not be dropped..."
                                rows={3}
                                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-500 focus:border-gray-500 resize-none"
                                disabled={!!processingId}
                            />
                        </div>
                        <div className="px-6 py-4 border-t border-gray-200 bg-gray-50 rounded-b-xl flex items-center gap-3">
                            <button
                                onClick={() => { setRejectModal({ isOpen: false, requestId: null, planTitle: '' }); setRejectReason(''); }}
                                disabled={!!processingId}
                                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleReject}
                                disabled={!!processingId}
                                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors text-sm font-medium disabled:opacity-50"
                            >
                                {processingId ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                                {processingId ? 'Rejecting...' : 'Reject & Keep Open'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── Admin Grade Modal ─── */}
            <GradeActionPlanModal
                isOpen={gradeModal.isOpen}
                onClose={() => setGradeModal({ isOpen: false, plan: null })}
                onGrade={handleGrade}
                plan={gradeModal.plan}
            />

            {/* ─── Escalation Resolution Modal ─── */}
            <ResolutionModal
                isOpen={resolutionModal.isOpen}
                onClose={() => !escalationUpdating && setResolutionModal({ isOpen: false, item: null })}
                onResolve={handleConfirmResolution}
                item={resolutionModal.item}
                isLoading={escalationUpdating === resolutionModal.item?.id}
            />

            {/* ─── View Detail Modal (escalation + grading cards) ─── */}
            {viewPlan && (
                <ViewDetailModal
                    plan={viewPlan}
                    onClose={() => {
                        setViewPlan(null);
                        // Re-fetch instruction status
                        if (escalationPlans.length > 0) {
                            const ids = escalationPlans.map(p => p.id);
                            withTimeout(
                                supabase.from('progress_logs').select('action_plan_id, message')
                                    .in('action_plan_id', ids)
                                    .like('message', '%[MANAGEMENT INSTRUCTION]%'),
                                5000
                            ).then(({ data }) => {
                                if (data) setInstructedPlanIds(new Set(data.map(r => r.action_plan_id)));
                            }).catch(() => { });
                        }
                    }}
                    onEdit={!isExecutive ? (plan) => { setViewPlan(null); } : undefined}
                    onUpdateStatus={undefined}
                    onEscalate={undefined}
                    onRefresh={refetch}
                />
            )}

            {/* ═══ SYSTEM TASK MODALS (merged from ApprovalInbox) ═══ */}

            {/* Unlock Reject Modal */}
            {unlockRejectModalOpen && unlockRejectingGroup && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                                <AlertCircle className="w-5 h-5 text-red-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Reject Batch Request</h3>
                                <p className="text-sm text-gray-500">{unlockRejectingGroup.month} {unlockRejectingGroup.year} • {unlockRejectingGroup.items.length} item(s)</p>
                            </div>
                        </div>
                        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
                            <p className="text-sm text-amber-800">
                                <strong>⚠️ Warning:</strong> Rejecting will force the user to Carry Over or Drop these {unlockRejectingGroup.items.length} item(s) via the Resolution Wizard.
                            </p>
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Rejection Reason (Optional)</label>
                            <textarea value={unlockRejectReason} onChange={(e) => setUnlockRejectReason(e.target.value)}
                                placeholder="Explain why this batch request is being rejected..."
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-red-500 focus:border-red-500 resize-none" rows={3} />
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => { setUnlockRejectModalOpen(false); setUnlockRejectingGroup(null); }}
                                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">Cancel</button>
                            <button onClick={handleUnlockBatchReject} disabled={unlockProcessingKey === unlockRejectingGroup?.key}
                                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 transition-colors">
                                {unlockProcessingKey === unlockRejectingGroup?.key ? 'Rejecting...' : `Reject ${unlockRejectingGroup.items.length} Item(s)`}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Duration Picker Modal */}
            {durationModalOpen && approvingGroup && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                <Timer className="w-5 h-5 text-blue-700" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Set Unlock Duration</h3>
                                <p className="text-sm text-gray-500">{approvingGroup.month} {approvingGroup.year} • {approvingGroup.items.length} item(s)</p>
                            </div>
                        </div>
                        <p className="text-sm text-gray-600 mb-4">How long should the user have access to edit these locked plans?</p>
                        <div className="flex gap-2 mb-4">
                            {[{ label: '24 Hours', hours: 24 }, { label: '48 Hours', hours: 48 }, { label: '1 Week', hours: 168 }].map(({ label, hours }) => (
                                <button key={hours} onClick={() => setPresetDuration(hours)}
                                    className="flex-1 px-3 py-2 text-sm font-medium border border-gray-200 rounded-lg hover:bg-blue-50 hover:border-blue-300 hover:text-blue-800 transition-colors">{label}</button>
                            ))}
                        </div>
                        <div className="mb-4">
                            <label className="block text-sm font-medium text-gray-700 mb-1">Custom Deadline</label>
                            <input type="datetime-local" value={customExpiryDate} onChange={(e) => setCustomExpiryDate(e.target.value)}
                                min={formatDatetimeLocal(new Date())}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-600 focus:border-blue-600" />
                        </div>
                        {customExpiryDate && (
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                                <Unlock className="w-4 h-4 text-blue-700 flex-shrink-0" />
                                <p className="text-sm text-brand">Will re-lock on <strong>{formatExpiryDisplay(customExpiryDate)}</strong></p>
                            </div>
                        )}
                        <div className="flex gap-3">
                            <button onClick={() => { setDurationModalOpen(false); setApprovingGroup(null); }}
                                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">Cancel</button>
                            <button onClick={handleConfirmApprove} disabled={!customExpiryDate || unlockProcessingKey === approvingGroup?.key}
                                className="flex-1 px-4 py-2 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600 disabled:opacity-50 transition-colors font-medium">
                                {unlockProcessingKey === approvingGroup?.key ? (
                                    <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Approving...</span>
                                ) : 'Confirm & Unlock'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Revoke Confirmation Modal */}
            {revokeConfirmOpen && revokeTarget && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
                    <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
                        <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                                <ShieldOff className="w-5 h-5 text-red-600" />
                            </div>
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Revoke Access</h3>
                                <p className="text-sm text-gray-500">
                                    {revokeTarget.requester?.full_name || 'Unknown'} • {revokeTarget.month} {revokeTarget.year} • {revokeTarget.items.length} item(s)
                                </p>
                            </div>
                        </div>
                        <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4">
                            <p className="text-sm text-red-800">
                                This will immediately re-lock {revokeTarget.items.length} plan(s). The user will lose edit access. They can submit a new unlock request if needed.
                            </p>
                        </div>
                        <div className="bg-gray-50 rounded-lg px-4 py-3 mb-4 text-sm text-gray-600">
                            <span className="font-medium">Current expiry:</span> {formatExpiryDisplay(revokeTarget.approved_until)}
                            <span className="ml-2 text-gray-500">({formatTimeRemaining(revokeTarget.approved_until)})</span>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => { setRevokeConfirmOpen(false); setRevokeTarget(null); }}
                                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors">Cancel</button>
                            <button onClick={handleRevoke} disabled={revokingId === revokeTarget?.key}
                                className="flex-1 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 transition-colors font-medium">
                                {revokingId === revokeTarget?.key ? (
                                    <span className="flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Revoking...</span>
                                ) : 'Revoke Now'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
