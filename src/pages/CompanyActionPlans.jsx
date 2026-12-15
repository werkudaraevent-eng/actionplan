import { useState, useMemo, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, FileSpreadsheet, FileText, RotateCcw, Loader2, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useCompanyContext } from '../context/CompanyContext';
import { useActionPlans } from '../hooks/useActionPlans';
import { useDepartments } from '../hooks/useDepartments';
import { usePermission } from '../hooks/usePermission';
import GlobalStatsGrid from '../components/dashboard/GlobalStatsGrid';
import UnifiedPageHeader from '../components/layout/UnifiedPageHeader';
import DataTable, { useColumnVisibility } from '../components/action-plan/DataTable';
import ActionPlanModal from '../components/action-plan/ActionPlanModal';
import ConfirmationModal from '../components/common/ConfirmationModal';
import GradeActionPlanModal from '../components/action-plan/GradeActionPlanModal';
import ExportConfigModal from '../components/action-plan/ExportConfigModal';
import { useToast } from '../components/common/Toast';
import { getCarryOverLevel } from '../utils/resolutionWizardUtils';
import { getPicDisplayName, collectAllPicUuids, batchResolveProfiles } from '../utils/picUtils';
import { usePicProfiles } from '../hooks/usePicProfiles';
import { getFailureReason } from '../utils/failureReasonUtils';
import { filterCompanyRows, buildDivisionFingerprint } from '../utils/divisionManagementUtils';

const CURRENT_YEAR = new Date().getFullYear();

// Month order for sorting and filtering
const MONTHS_ORDER = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_INDEX = Object.fromEntries(MONTHS_ORDER.map((m, i) => [m, i]));

export default function CompanyActionPlans({ initialStatusFilter = '', initialDeptFilter = '', initialActiveTab = 'all_records', highlightPlanId = '' }) {
  const { isAdmin, isExecutive } = useAuth();
  const { can } = usePermission();
  const canEdit = !isExecutive; // Executives have read-only access
  const canExport = can('report', 'export');
  const { toast } = useToast();
  const { activeCompanyId, isHoldingContext, sandboxCompanyIds, loading: companyLoading } = useCompanyContext();
  // Holding is a consolidated view across every subsidiary, which useActionPlans expresses
  // as a null company. Collapsing that to the hydration sentinel left this page permanently
  // empty in group context, so the two cases are kept apart.
  const effectiveCompanyId = isHoldingContext ? null : activeCompanyId;
  const safeCompanyId = companyLoading || (!isHoldingContext && !activeCompanyId) ? '__pending__' : effectiveCompanyId;
  const { departments: companyDepartments } = useDepartments(effectiveCompanyId);
  const [divisions, setDivisions] = useState([]);
  // Fetch ALL plans (no department filter) scoped to active company
  const { plans, loading, refetch, updatePlan, deletePlan, updateStatus, gradePlan, carryOverPlan, resetPlan } = useActionPlans(
    null,
    safeCompanyId,
    isHoldingContext ? sandboxCompanyIds : []
  );
  const { profileMap } = usePicProfiles(plans);
  const plansWithDivision = useMemo(() => plans.map((plan) => ({
    ...plan,
    division: plan.division || divisions.find((division) => division.id === plan.division_id) || null,
  })), [plans, divisions]);

  // Department and division master data is fetched per company, so in group context the
  // filters are built from the plans on screen instead — that spans every subsidiary and
  // can never offer a value the table has no rows for.
  const departments = useMemo(() => {
    if (!isHoldingContext) return companyDepartments;
    const seen = new Map();
    plans.forEach((plan) => {
      if (plan.department_code && !seen.has(plan.department_code)) {
        seen.set(plan.department_code, { code: plan.department_code, name: plan.department_code });
      }
    });
    return [...seen.values()].sort((left, right) => left.code.localeCompare(right.code));
  }, [isHoldingContext, companyDepartments, plans]);

  const divisionOptions = useMemo(() => {
    if (!isHoldingContext) return divisions;
    const seen = new Map();
    plansWithDivision.forEach((plan) => {
      if (plan.division_id && plan.division?.code && !seen.has(plan.division_id)) {
        seen.set(plan.division_id, {
          id: plan.division_id,
          code: plan.division.code,
          name: plan.division.name || plan.division.code,
          department_code: plan.department_code,
        });
      }
    });
    return [...seen.values()].sort((left, right) => left.code.localeCompare(right.code));
  }, [isHoldingContext, divisions, plansWithDivision]);

  useEffect(() => {
    if (!effectiveCompanyId) return;
    let cancelled = false;
    Promise.all([
      supabase.from('divisions').select('id, company_id, department_code, code, name, is_active').eq('company_id', effectiveCompanyId).eq('is_active', true).order('code'),
    ]).then(([divisionsResult]) => {
      if (cancelled) return;
      setDivisions(filterCompanyRows(divisionsResult.data, effectiveCompanyId));
    });
    return () => { cancelled = true; };
  }, [activeCompanyId]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [showExportModal, setShowExportModal] = useState(false);

  // Smart modal navigation: counter to signal when edit modal closes
  const [editModalClosedCounter, setEditModalClosedCounter] = useState(0);

  // Column visibility
  const { visibleColumns, columnOrder, toggleColumn, moveColumn, reorderColumns, resetColumns } = useColumnVisibility();

  // ─── URL-Driven Filter State ───
  // All filters are synced to URL query params so state survives page refresh.
  const [searchParams, setSearchParams] = useSearchParams();

  // Helper: merge a single param into the URL without wiping unrelated ones
  const setParam = useCallback((key, value, defaultValue) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (value === defaultValue || value === '' || value === undefined) {
        next.delete(key); // Clean URL: omit default values
      } else {
        next.set(key, value);
      }
      return next;
    }, { replace: true });
  }, [setSearchParams]);

  // Read filters from URL, fallback to defaults
  const searchQuery = searchParams.get('q') || '';
  const setSearchQuery = useCallback((v) => setParam('q', v, ''), [setParam]);
  const startMonth = searchParams.get('startMonth') || 'Jan';
  const setStartMonth = useCallback((v) => setParam('startMonth', v, 'Jan'), [setParam]);
  const endMonth = searchParams.get('endMonth') || 'Dec';
  const setEndMonth = useCallback((v) => setParam('endMonth', v, 'Dec'), [setParam]);
  const setMonthRange = useCallback((start, end) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      if (start === 'Jan') next.delete('startMonth'); else next.set('startMonth', start);
      if (end === 'Dec') next.delete('endMonth'); else next.set('endMonth', end);
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const selectedStatus = searchParams.get('status') || initialStatusFilter || 'all';
  const setSelectedStatus = useCallback((v) => setParam('status', v, 'all'), [setParam]);
  const selectedDept = searchParams.get('dept') || initialDeptFilter || 'all';
  const setSelectedDept = useCallback((v) => setParam('dept', v, 'all'), [setParam]);
  const selectedDivision = searchParams.get('division') ?? 'all';
  const setSelectedDivision = useCallback((v) => setParam('division', v, 'all'), [setParam]);
  const selectedCategory = searchParams.get('category') || 'all';
  const setSelectedCategory = useCallback((v) => setParam('category', v, 'all'), [setParam]);
  const selectedCarryOver = searchParams.get('carryOver') || 'all';
  const selectedReason = searchParams.get('reason') || '';
  const clearReasonFilter = useCallback(() => setParam('reason', '', ''), [setParam]);

  const [exporting, setExporting] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Dynamic annual target from company settings
  const [annualTarget, setAnnualTarget] = useState(null);

  // Fetch annual target for the current year, scoped to active company
  useEffect(() => {
    const fetchTarget = async () => {
      if (!activeCompanyId) return;

      const { data } = await supabase
        .from('annual_targets')
        .select('target_percentage')
        .eq('year', CURRENT_YEAR)
        .eq('company_id', activeCompanyId)
        .single();

      setAnnualTarget(data?.target_percentage || null);
    };

    fetchTarget();
  }, [activeCompanyId]);

  // Legacy: Keep selectedMonth for backward compatibility
  const selectedMonth = startMonth === endMonth ? startMonth : 'all';

  // Delete confirmation modal state
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, planId: null, planTitle: '' });
  const [deleting, setDeleting] = useState(false);

  // Grade modal state
  const [gradeModal, setGradeModal] = useState({ isOpen: false, plan: null });

  // Soft refresh state
  const [isRefreshing, setIsRefreshing] = useState(false);



  // Combined filter logic
  const filteredPlans = useMemo(() => {
    const startIdx = MONTH_INDEX[startMonth] ?? 0;
    const endIdx = MONTH_INDEX[endMonth] ?? 11;

    // Otherwise apply normal filters for "all_records" tab
    const filtered = plansWithDivision.filter((plan) => {
      // Department filter - STRICT CODE COMPARISON
      if (selectedDept && selectedDept !== 'all' && selectedDept !== 'All' && selectedDept !== 'All Departments') {
        const filterCode = selectedDept.trim().toUpperCase();
        const planCode = (plan.department_code || '').trim().toUpperCase();

        if (planCode !== filterCode) {
          return false;
        }
      }

      // Division filter includes department-level plans when specific division selected.
      if (selectedDivision !== 'all') {
        const divisionMatches = selectedDivision === '' ? !plan.division_id : plan.division_id === selectedDivision;
        if (!divisionMatches) return false;
      }

      // Month range filter
      const planMonthIdx = MONTH_INDEX[plan.month];
      if (planMonthIdx !== undefined && (planMonthIdx < startIdx || planMonthIdx > endIdx)) {
        return false;
      }

      // Status filter
      if (selectedStatus !== 'all' && plan.status !== selectedStatus) {
        return false;
      }

      // Category filter (UH, H, M, L)
      if (selectedCategory !== 'all') {
        const planCategory = (plan.category || '').toUpperCase();
        // Extract the category code (first word before space or parenthesis)
        const planCategoryCode = planCategory.split(/[\s(]/)[0];
        if (planCategoryCode !== selectedCategory.toUpperCase()) {
          return false;
        }
      }

      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const searchableFields = [
          plan.goal_strategy,
          plan.action_plan,
          plan.indicator,
          getPicDisplayName(plan, profileMap),
          plan.legacy_pic_text || plan.pic,
          plan.remark,
          plan.department_code,
        ].filter(Boolean);

        const matchesSearch = searchableFields.some((field) =>
          field.toLowerCase().includes(query)
        );

        if (!matchesSearch) return false;
      }

      // Carry-over filter
      if (selectedCarryOver !== 'all') {
        const level = getCarryOverLevel(plan);
        switch (selectedCarryOver) {
          case 'co': if (level <= 0) return false; break;
          case '1': if (level !== 1) return false; break;
          case '2': if (level !== 2) return false; break;
          case '3+': if (level < 3) return false; break;
          case 'normal': if (level !== 0) return false; break;
          default: break;
        }
      }

      // Failure reason filter (from Risk & Bottleneck "By Reason" drill-down)
      if (selectedReason) {
        if (plan.status !== 'Not Achieved') return false;
        if (getFailureReason(plan) !== selectedReason) return false;
      }

      return true;
    });

    return filtered;
  }, [plansWithDivision, selectedDept, selectedDivision, startMonth, endMonth, selectedStatus, selectedCategory, searchQuery, selectedCarryOver, selectedReason, profileMap]);

  // Pre-calculate consolidated count for the export modal
  // Uses same fingerprint logic as the actual consolidation
  const consolidatedCount = useMemo(() => {
    const grouped = new Set();
    filteredPlans.forEach(row => {
      const fingerprint = buildDivisionFingerprint(row);
      grouped.add(fingerprint);
    });
    return grouped.size;
  }, [filteredPlans]);

  const hasActiveFilters = selectedDept !== 'all' || selectedDivision !== 'all' || (startMonth !== 'Jan' || endMonth !== 'Dec') || selectedStatus !== 'all' || selectedCategory !== 'all' || searchQuery.trim() || selectedCarryOver !== 'all' || selectedReason;

  const clearAllFilters = () => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      ['q', 'startMonth', 'endMonth', 'status', 'dept', 'division', 'category', 'carryOver', 'reason'].forEach(k => next.delete(k));
      return next;
    }, { replace: true });
  };

  const clearMonthFilter = () => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev);
      next.delete('startMonth');
      next.delete('endMonth');
      return next;
    }, { replace: true });
  };

  // Soft refresh handler - re-fetches data without page reload
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
      // Small delay so user feels the "work" happening
      await new Promise(resolve => setTimeout(resolve, 400));
    } finally {
      setIsRefreshing(false);
    }
  };

  // Export Excel handler
  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const columns = [
        { key: 'department_code', label: 'Department' },
        { key: 'division_code', label: 'Division' },
        { key: 'month', label: 'Month' },
        { key: 'category', label: 'Category' },
        { key: 'area_focus', label: 'Focus Area' },
        { key: 'goal_strategy', label: 'Goal/Strategy' },
        { key: 'action_plan', label: 'Action Plan' },
        { key: 'indicator', label: 'Indicator' },
        { key: 'pic', label: 'PIC' },  // Uses legacy_pic_text in value resolution below
        { key: 'evidence', label: 'Evidence' },
        { key: 'status', label: 'Status' },
        { key: 'root_cause', label: 'Reason for Non-Achievement' },
        { key: 'failure_details', label: 'Failure Details' },
        { key: 'score', label: 'Score' },
        { key: 'max_possible_score', label: 'Max Score' },
        { key: 'carry_over', label: 'Carry Over' },
        { key: 'carried_from', label: 'Carried From' },
        { key: 'carried_to_month', label: 'Carried To' },
        { key: 'late_level', label: 'Late Level' },
        { key: 'carry_over_status', label: 'Carry Over Status' },
        { key: 'resolution_type', label: 'Resolution' },
        { key: 'outcome_link', label: 'Proof of Evidence' },
        { key: 'remark', label: 'Remarks' },
        { key: 'created_at', label: 'Created At' },
      ];

      const exportData = filteredPlans.map(plan => {
        const row = {};
        columns.forEach(col => {
          let value = plan[col.key] ?? '';

          // PIC: resolve UUIDs from pic_ids to display names, same as table/PDF
          if (col.key === 'pic') {
            value = getPicDisplayName(plan, profileMap);
          } else if (col.key === 'division_code') {
            value = plan.division?.code || plan.division_code || (plan.division_id ? plan.division_id.slice(0, 8) : 'Department level');
          }

          // Handle special computed columns
          if (col.key === 'root_cause') {
            // Only populate for "Not Achieved" status
            if (plan.status === 'Not Achieved') {
              value = plan.gap_category === 'Other' && plan.specify_reason
                ? `Other: ${plan.specify_reason}`
                : (plan.gap_category || '-');
            } else {
              value = '-';
            }
          } else if (col.key === 'failure_details') {
            // Only populate for "Not Achieved" status
            value = plan.status === 'Not Achieved' ? (plan.gap_analysis || '-') : '-';
          } else if (col.key === 'created_at' && value) {
            value = new Date(value).toLocaleDateString();
          } else if (col.key === 'score') {
            // plan.score does not exist; the graded value lives in quality_score.
            value = plan.quality_score ?? '';
          } else if (col.key === 'carry_over') {
            value = plan.is_carry_over ? 'Yes' : 'No';
          } else if (col.key === 'carried_from') {
            value = plan.origin_plan?.month ? `${plan.origin_plan.month} ${plan.origin_plan.year ?? ''}`.trim() : '';
          } else if (col.key === 'late_level') {
            value = getCarryOverLevel(plan) || '';
          }

          row[col.label] = value;
        });
        return row;
      });

      // Create worksheet and workbook
      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Action Plans');

      // Set column widths
      ws['!cols'] = columns.map(() => ({ wch: 20 }));

      // Generate filename and download
      const timestamp = new Date().toISOString().split('T')[0];
      XLSX.writeFile(wb, `All_Action_Plans_${CURRENT_YEAR}_${timestamp}.xlsx`);
    } catch (error) {
      console.error('Export failed:', error);
      toast({ title: 'Export Failed', description: 'Failed to export data. Please try again.', variant: 'error' });
    } finally {
      setExporting(false);
    }
  };

  // Export PDF handler - Mirrors current table state (WYSIWYG)
  const handleExportPDF = async (config = {}) => {
    const { includesSummary = true, isConsolidated = false } = config;

    setExportingPdf(true);
    setShowExportModal(false);

    try {
      // Month order for chronological sorting
      const monthMap = {
        'Jan': 1, 'Feb': 2, 'Mar': 3, 'Apr': 4, 'May': 5, 'Jun': 6,
        'Jul': 7, 'Aug': 8, 'Sep': 9, 'Oct': 10, 'Nov': 11, 'Dec': 12
      };

      // Consolidation helper - merges duplicate plans into single rows with grouped months
      // CRITICAL: Uses strict string sanitization to ensure proper matching
      const consolidateData = (data) => {
        const grouped = {};

        data.forEach(row => {
          // Create a strict content fingerprint
          // ONLY include fields that define the "same" action plan
          // EXCLUDE: id, created_at, updated_at, month, status, score, remark, outcome_link
          // SANITIZE: trim whitespace, normalize to lowercase for comparison
          const fingerprint = buildDivisionFingerprint(row);

          if (!grouped[fingerprint]) {
            // First occurrence: Clone row and init months array
            grouped[fingerprint] = { ...row, _monthsList: [row.month] };
          } else {
            // Duplicate found: Just push the month (avoid duplicates)
            if (!grouped[fingerprint]._monthsList.includes(row.month)) {
              grouped[fingerprint]._monthsList.push(row.month);
            }
          }
        });

        // Convert back to array and format the 'Month' column
        return Object.values(grouped).map(item => {
          // Remove duplicate months and sort chronologically
          const uniqueMonths = [...new Set(item._monthsList)];
          uniqueMonths.sort((a, b) => (monthMap[a] || 99) - (monthMap[b] || 99));

          // Format month label based on count
          let monthLabel = '';
          if (uniqueMonths.length === 12) {
            monthLabel = `FY ${CURRENT_YEAR} (Jan-Dec)`;
          } else if (uniqueMonths.length > 3) {
            // Range format for 4+ months: "Jan - Jun (6mo)"
            monthLabel = `${uniqueMonths[0]} - ${uniqueMonths[uniqueMonths.length - 1]} (${uniqueMonths.length}mo)`;
          } else if (uniqueMonths.length > 1) {
            // List format for 2-3 months: "Jan, Feb, Mar"
            monthLabel = uniqueMonths.join(', ');
          } else {
            monthLabel = uniqueMonths[0] || '-';
          }

          // Clean up internal property and return
          const { _monthsList, ...cleanItem } = item;
          return { ...cleanItem, month: monthLabel };
        });
      };

      // Use filteredPlans directly - already filtered by current UI filters
      // Apply multi-level sorting: Department (Primary) -> Month (Secondary, chronological)
      let sortedData = [...filteredPlans].sort((a, b) => {
        // Primary: Sort by department
        const deptA = (a.department_code || '').toLowerCase();
        const deptB = (b.department_code || '').toLowerCase();
        const deptCompare = deptA.localeCompare(deptB);
        if (deptCompare !== 0) return deptCompare;

        // Secondary: Sort by month (chronological)
        const monthA = monthMap[a.month] || 99;
        const monthB = monthMap[b.month] || 99;
        return monthA - monthB;
      });

      // Apply consolidation if enabled
      const dataToExport = isConsolidated ? consolidateData(sortedData) : sortedData;

      // Resolve PIC UUIDs to display names for PDF
      const allPicUuids = collectAllPicUuids(dataToExport);
      const profileMap = await batchResolveProfiles(allPicUuids);

      if (dataToExport.length === 0) {
        toast({ title: 'No Data', description: 'No action plans to export.', variant: 'warning' });
        setExportingPdf(false);
        return;
      }

      // Helper: Truncate long URLs to a readable format for PDF cells
      const truncateUrl = (url, maxLen = 45) => {
        if (!url || url === '-') return url;
        try {
          const u = new URL(url);
          const host = u.hostname.replace('www.', '');
          const pathParts = u.pathname.split('/').filter(Boolean);
          const fileName = pathParts[pathParts.length - 1] || '';
          const short = pathParts.length > 1
            ? `${host}/.../${decodeURIComponent(fileName)}`
            : `${host}/${decodeURIComponent(fileName)}`;
          return short.length > maxLen ? short.substring(0, maxLen - 1) + '…' : short;
        } catch {
          return url.length > maxLen ? url.substring(0, maxLen - 1) + '…' : url;
        }
      };

      // Column definitions - ALL columns have fixedWidth to enforce proportional
      // layout and prevent any single column from cannibalizing the others.
      // Total budget for landscape A4: ~273mm usable (297 - 2*12 margin).
      const COLUMN_DEFS = {
        dept: { label: 'Dept', fixedWidth: 14, align: 'center', getValue: (p) => String(p.department_code || '-') },
        month: { label: 'Month', fixedWidth: isConsolidated ? 26 : 14, align: 'center', getValue: (p) => String(p.month || '-') },
        category: { label: 'Category', fixedWidth: 18, align: 'center', getValue: (p) => String(p.category || '-') },
        area_focus: { label: 'Area Focus', fixedWidth: 26, align: 'left', getValue: (p) => String(p.area_focus || '-') },
        goal_strategy: { label: 'Goal/Strategy', fixedWidth: 34, align: 'left', getValue: (p) => String(p.goal_strategy || '-') },
        action_plan: { label: 'Action Plan', fixedWidth: 40, align: 'left', getValue: (p) => String(p.action_plan || '-') },
        indicator: { label: 'Indicator', fixedWidth: 30, align: 'left', getValue: (p) => String(p.indicator || '-') },
        pic: { label: 'PIC', fixedWidth: 22, align: 'left', getValue: (p) => getPicDisplayName(p, profileMap) },
        evidence: { label: 'Evidence', fixedWidth: 26, align: 'left', getValue: (p) => String(p.evidence || '-') },
        status: { label: 'Status', fixedWidth: 20, align: 'center', getValue: (p) => String(p.status || '-') },
        score: { label: 'Score', fixedWidth: 12, align: 'center', getValue: (p) => p.quality_score != null ? `${p.quality_score}%` : '-' },
        outcome: { label: 'Proof', fixedWidth: 36, align: 'left', getValue: (p) => truncateUrl(p.outcome_link || '-') },
        division: { label: 'Division', fixedWidth: 20, align: 'left', getValue: (p) => String(p.division?.code || p.division_code || (p.division_id ? p.division_id.slice(0, 8) : 'Department level')) },
        remark: { label: 'Remark', fixedWidth: 28, align: 'left', getValue: (p) => String(p.remark || '-') },
      };

      // Build active columns from table's columnOrder and visibleColumns state
      // Always include Dept at start for company-wide view
      const tableCols = columnOrder.filter(colId => visibleColumns[colId] && COLUMN_DEFS[colId]);
      const finalCols = ['dept', ...tableCols];

      // Build table headers and row builder
      const tableHead = [finalCols.map(c => COLUMN_DEFS[c]?.label || c)];
      const buildRow = (p) => finalCols.map(c => COLUMN_DEFS[c]?.getValue(p) || '-');
      const statusColIdx = finalCols.indexOf('status');
      const outcomeColIdx = finalCols.indexOf('outcome');

      // Build column styles — proportional widths to fill the full page
      const colStyles = {};
      const usableWidth = 273; // A4 landscape: 297mm - 2*12mm margins
      const totalWeight = finalCols.reduce((sum, colId) => sum + (COLUMN_DEFS[colId]?.fixedWidth || 20), 0);

      finalCols.forEach((colId, idx) => {
        const def = COLUMN_DEFS[colId];
        const weight = def?.fixedWidth || 20;
        colStyles[idx] = {
          cellWidth: (weight / totalWeight) * usableWidth,
          halign: def?.align || 'left',
          ...(def?.fontSize ? { fontSize: def.fontSize } : {}),
        };
      });

      // Create PDF document - LANDSCAPE A4
      const doc = new jsPDF('landscape', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 12;
      const generatedDate = new Date().toLocaleDateString('en-US', {
        year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });

      // Helper: Add header
      const addHeader = () => {
        doc.setFillColor(13, 148, 136);
        doc.rect(0, 0, pageWidth, 18, 'F');
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(255, 255, 255);
        doc.text('Werkudara Group - Action Plan Report', margin, 12);
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Company-Wide | FY ${CURRENT_YEAR}`, pageWidth - margin, 12, { align: 'right' });
      };

      // Helper: Add footer
      const addFooter = (pageNum, totalPages) => {
        doc.setFontSize(8);
        doc.setTextColor(128, 128, 128);
        doc.setFont('helvetica', 'normal');
        doc.text(`Generated on ${generatedDate}`, margin, pageHeight - 8);
        doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 8, { align: 'right' });
        doc.setDrawColor(200, 200, 200);
        doc.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);
      };

      // Add first page header
      addHeader();

      // Report info
      let yPosition = 26;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      doc.text(`Total: ${dataToExport.length} Action Plans | ${finalCols.length} Columns`, margin, yPosition);
      yPosition += 6;

      // Build table body
      const tableBody = dataToExport.map(buildRow);

      // Generate table
      autoTable(doc, {
        startY: yPosition,
        head: tableHead,
        body: tableBody,
        theme: 'grid',
        styles: { fontSize: 7, cellPadding: 1.5, overflow: 'linebreak', valign: 'middle' },
        headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: 'bold', fontSize: 7.5, halign: 'center', valign: 'middle', cellPadding: 2 },
        bodyStyles: { fontSize: 7, cellPadding: 1.5, valign: 'middle', overflow: 'linebreak' },
        columnStyles: colStyles,
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { top: 28, bottom: 20, left: margin, right: margin },
        tableLineColor: [200, 200, 200],
        tableLineWidth: 0.1,
        tableWidth: 'auto',
        didDrawPage: () => {
          doc.setFillColor(13, 148, 136);
          doc.rect(0, 0, pageWidth, 18, 'F');
          doc.setFontSize(14);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(255, 255, 255);
          doc.text('Werkudara Group - Action Plan Report', margin, 12);
          doc.setFontSize(10);
          doc.setFont('helvetica', 'normal');
          doc.text(`Company-Wide | FY ${CURRENT_YEAR}`, pageWidth - margin, 12, { align: 'right' });
        },
        willDrawCell: (data) => {
          if (statusColIdx >= 0 && data.section === 'body' && data.column.index === statusColIdx) {
            const status = data.cell.raw;
            if (status === 'Achieved') doc.setTextColor(22, 163, 74);
            else if (status === 'Not Achieved') doc.setTextColor(220, 38, 38);
            else if (status === 'On Progress') doc.setTextColor(37, 99, 235);
            else doc.setTextColor(107, 114, 128);
          }
          // Blue text for proof links
          if (outcomeColIdx >= 0 && data.section === 'body' && data.column.index === outcomeColIdx) {
            const plan = dataToExport[data.row.index];
            if (plan?.outcome_link && plan.outcome_link !== '-') {
              doc.setTextColor(2, 55, 141); // Corporate blue #02378D
            }
          }
        },
        didDrawCell: (data) => {
          doc.setTextColor(0, 0, 0);
          // Add clickable link for Proof column
          if (outcomeColIdx >= 0 && data.section === 'body' && data.column.index === outcomeColIdx) {
            const plan = dataToExport[data.row.index];
            const url = plan?.outcome_link;
            if (url && url.startsWith('http')) {
              doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url });
            }
          }
        },
      });

      // Add Summary Page (optional)
      if (includesSummary) {
        doc.addPage();
        addHeader();

        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(31, 41, 55);
        doc.text('Executive Summary', margin, 32);

        let summaryY = 45;

        const priorityConfig = {
          'UH (Ultra High)': { color: [220, 38, 38], shortLabel: 'Ultra High' },
          'H (High)': { color: [234, 88, 12], shortLabel: 'High' },
          'M (Medium)': { color: [202, 138, 4], shortLabel: 'Medium' },
          'L (Low)': { color: [22, 163, 74], shortLabel: 'Low' },
          'Uncategorized': { color: [107, 114, 128], shortLabel: 'Uncategorized' }
        };
        const priorityOrder = ['UH (Ultra High)', 'H (High)', 'M (Medium)', 'L (Low)', 'Uncategorized'];

        const categoryToBucket = (category) => {
          if (!category || typeof category !== 'string') return 'Uncategorized';
          const normalized = category.trim();
          if (normalized.includes('Ultra High') || normalized === 'UH') return 'UH (Ultra High)';
          if (normalized.includes('High') && !normalized.includes('Ultra')) return 'H (High)';
          if (normalized.includes('Medium') || normalized === 'M') return 'M (Medium)';
          if (normalized.includes('Low') || normalized === 'L') return 'L (Low)';
          return 'Uncategorized';
        };

        const drawBullet = (x, y, color) => {
          doc.setFillColor(color[0], color[1], color[2]);
          doc.circle(x, y - 1.5, 2, 'F');
        };

        // Priority Breakdown
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(margin, summaryY - 5, 120, 60, 3, 3, 'F');
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(31, 41, 55);
        doc.text('Priority Distribution', margin + 5, summaryY + 3);

        summaryY += 12;
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');

        const priorityCounts = {};
        priorityOrder.forEach(k => { priorityCounts[k] = 0; });
        dataToExport.forEach(p => { priorityCounts[categoryToBucket(p.category)]++; });

        priorityOrder.forEach(priorityKey => {
          const count = priorityCounts[priorityKey];
          if (count > 0) {
            const cfg = priorityConfig[priorityKey];
            const percentage = ((count / dataToExport.length) * 100).toFixed(1);
            drawBullet(margin + 7, summaryY, cfg.color);
            doc.setTextColor(cfg.color[0], cfg.color[1], cfg.color[2]);
            doc.text(`${cfg.shortLabel}:`, margin + 12, summaryY);
            doc.setTextColor(31, 41, 55);
            doc.text(`${count} items (${percentage}%)`, margin + 45, summaryY);
            summaryY += 7;
          }
        });

        summaryY += 3;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(13, 148, 136);
        doc.text(`Total: ${dataToExport.length} action plans`, margin + 5, summaryY);

        // Status Breakdown
        summaryY = 45;
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(margin + 130, summaryY - 5, 120, 60, 3, 3, 'F');
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(31, 41, 55);
        doc.text('Status Breakdown', margin + 135, summaryY + 3);

        summaryY += 12;
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');

        const statusCounts = {};
        const statusColors = { 'Achieved': [22, 163, 74], 'On Progress': [37, 99, 235], 'Open': [107, 114, 128], 'Not Achieved': [220, 38, 38] };

        dataToExport.forEach(p => {
          const status = p.status || 'Unknown';
          statusCounts[status] = (statusCounts[status] || 0) + 1;
        });

        Object.entries(statusCounts).forEach(([status, count]) => {
          const percentage = ((count / dataToExport.length) * 100).toFixed(1);
          const color = statusColors[status] || [107, 114, 128];
          doc.setTextColor(color[0], color[1], color[2]);
          doc.text(`${status}:`, margin + 135, summaryY);
          doc.setTextColor(31, 41, 55);
          doc.text(`${count} (${percentage}%)`, margin + 175, summaryY);
          summaryY += 7;
        });
      }

      // Add page numbers
      const totalPages = doc.internal.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        addFooter(i, totalPages);
      }

      // Save
      const timestamp = new Date().toISOString().split('T')[0];
      doc.save(`Werkudara_Action_Plans_${CURRENT_YEAR}_${timestamp}.pdf`);

      toast({ title: 'PDF Exported', description: 'Report generated successfully.', variant: 'success' });
    } catch (error) {
      console.error('PDF Export failed:', error);
      toast({ title: 'Export Failed', description: 'Failed to export PDF. Please try again.', variant: 'error' });
    } finally {
      setExportingPdf(false);
    }
  };

  const handleSave = async (formData) => {
    try {
      // FORCE REFETCH: Terminal Resolution banner triggers full reload
      if (formData._forceRefetch) {
        await refetch();
        return;
      }

      if (editData) {
        // Check if blocker will be auto-resolved (completing a blocked task)
        const originalPlan = plans.find(p => p.id === editData.id);
        const isCompletionStatus = formData.status === 'Achieved' || formData.status === 'Not Achieved';
        const blockerWasAutoResolved = isCompletionStatus && originalPlan?.is_blocked === true;

        await updatePlan(editData.id, {
          month: formData.month,
          division_id: formData.division_id || null,
          goal_strategy: formData.goal_strategy,
          action_plan: formData.action_plan,
          indicator: formData.indicator,
          pic_ids: formData.pic_ids,
          support_pic_ids: formData.support_pic_ids,
          report_format: formData.report_format,
          status: formData.status,
          outcome_link: formData.outcome_link,
          remark: formData.remark,
          // Multi-file evidence attachments
          ...(formData.attachments !== undefined && { attachments: formData.attachments }),
          // Gap analysis fields for "Not Achieved" status
          gap_category: formData.gap_category,
          gap_analysis: formData.gap_analysis,
          specify_reason: formData.specify_reason,
          // Follow-up action fields (Carry Over / Drop)
          ...(formData.resolution_type !== undefined && { resolution_type: formData.resolution_type }),
          ...(formData.is_drop_pending !== undefined && { is_drop_pending: formData.is_drop_pending }),
          ...(formData.is_carry_over !== undefined && { is_carry_over: formData.is_carry_over }),
          // Blocker fields (set by ActionPlanModal when "Blocked" is selected)
          ...(formData.is_blocked !== undefined && { is_blocked: formData.is_blocked }),
          ...(formData.blocker_reason !== undefined && { blocker_reason: formData.blocker_reason }),
          // Escalation fields (blocker category & attention level)
          ...(formData.blocker_category !== undefined && { blocker_category: formData.blocker_category }),
          ...(formData.attention_level !== undefined && { attention_level: formData.attention_level }),
        }, originalPlan);

        // Show toast if blocker was auto-resolved
        if (blockerWasAutoResolved) {
          toast({
            title: 'Plan Completed',
            description: 'Blocker has been automatically cleared.',
            variant: 'success'
          });
        }
      }
      setEditData(null);
      setIsModalOpen(false);
    } catch (error) {
      console.error('Save failed:', error);
      toast({ title: 'Save Failed', description: 'Failed to save. Please try again.', variant: 'error' });
    }
  };

  const handleDelete = (item) => {
    // Only prevent deletion if the plan is graded/locked by management
    // Users with delete permission can delete plans of ANY status (Open, On Progress, Achieved, Not Achieved)
    if (item.quality_score != null) {
      toast({ title: 'Action Denied', description: 'This plan has been graded by management and cannot be deleted.', variant: 'warning' });
      return;
    }
    setDeleteModal({
      isOpen: true,
      planId: item.id,
      planTitle: item.action_plan || item.goal_strategy || 'this action plan',
    });
  };

  const confirmDelete = async (deletionReason) => {
    if (!deleteModal.planId) return;
    setDeleting(true);
    try {
      await deletePlan(deleteModal.planId, deletionReason);
      setDeleteModal({ isOpen: false, planId: null, planTitle: '' });
    } catch (error) {
      console.error('Delete failed:', error);
      toast({ title: 'Delete Failed', description: 'Failed to delete. Please try again.', variant: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  const handleEdit = (item) => {
    setEditData(item);
    setIsModalOpen(true);
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      await updateStatus(id, newStatus);
    } catch (error) {
      console.error('Status update failed:', error);
      toast({ title: 'Update Failed', description: 'Failed to update status. Please try again.', variant: 'error' });
    }
  };

  const handleCompletionStatusChange = (item, newStatus) => {
    setEditData({ ...item, status: newStatus });
    setIsModalOpen(true);
  };

  // Grade modal handlers
  const handleOpenGradeModal = (item) => {
    setGradeModal({ isOpen: true, plan: item });
  };

  const handleGrade = async (planId, gradeData) => {
    try {
      await gradePlan(planId, gradeData);
      setGradeModal({ isOpen: false, plan: null });
    } catch (error) {
      console.error('Grade failed:', error);
      // Check for specific "recalled" error
      if (error.code === 'ITEM_RECALLED') {
        throw new Error('This item has been RECALLED by the department. Please refresh and try again.');
      }
      throw error;
    }
  };

  // Quick reset state (individual item reset from table)
  const [quickResetItem, setQuickResetItem] = useState(null);
  const [quickResetting, setQuickResetting] = useState(false);

  // Quick reset handler - opens confirmation, then wipes the item
  const handleQuickReset = (item) => {
    setQuickResetItem(item);
  };

  const confirmQuickReset = async () => {
    if (!quickResetItem) return;
    setQuickResetting(true);
    try {
      await resetPlan(quickResetItem.id);
      toast({ title: 'Reset Complete', description: 'Item has been wiped and reverted to Pending.', variant: 'success' });
      setQuickResetItem(null);
    } catch (error) {
      console.error('Quick reset failed:', error);
      toast({ title: 'Reset Failed', description: error.message || 'Failed to reset item.', variant: 'error' });
    } finally {
      setQuickResetting(false);
    }
  };



  return (
    <div className="flex-1 bg-gray-50 min-h-full">
      {/* Unified Page Header with Filters */}
      <UnifiedPageHeader
        title="All Action Plans"
        subtitle={`Company-wide Master Tracker — ${plans.length} total plans`}
        withFilters={true}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        startMonth={startMonth}
        setStartMonth={setStartMonth}
        endMonth={endMonth}
        setEndMonth={setEndMonth}
        setMonthRange={setMonthRange}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        selectedCategory={selectedCategory}
        setSelectedCategory={setSelectedCategory}
        columnVisibility={{ visibleColumns, columnOrder, toggleColumn, moveColumn, reorderColumns, resetColumns }}
        onClear={clearAllFilters}
        withDeptFilter={true}
        selectedDept={selectedDept}
        setSelectedDept={setSelectedDept}
        departments={departments}
        divisions={divisionOptions}
        selectedDivision={selectedDivision}
        setSelectedDivision={setSelectedDivision}
        selectedCarryOver={selectedCarryOver}
        onCarryOverChange={(val) => setParam('carryOver', val === 'all' ? '' : val)}
        searchPlaceholder="Search across all departments..."
        headerActions={
          <>
            {/* Soft Refresh Button */}
            <button
              onClick={handleRefresh}
              disabled={isRefreshing || loading}
              className="flex items-center gap-2 px-3 py-2.5 bg-white border border-gray-200 text-gray-600 rounded-lg hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <RotateCcw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
              <span className="text-sm font-medium">{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            {/* Export Buttons - Only visible if user has export permission */}
            {canExport && (
              <>
                <button
                  onClick={handleExportExcel}
                  disabled={exporting || filteredPlans.length === 0}
                  className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-gray-700 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  {exporting ? 'Exporting...' : 'Export Excel'}
                </button>
                <button
                  onClick={() => setShowExportModal(true)}
                  disabled={exportingPdf || filteredPlans.length === 0}
                  className="flex items-center gap-2 px-4 py-2.5 border border-gray-300 text-gray-700 bg-white rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <FileText className="w-4 h-4" />
                  {exportingPdf ? 'Exporting...' : 'Export PDF'}
                </button>
              </>
            )}
          </>
        }

      />

      {/* Scrollable Content Area */}
      <main className="p-6 space-y-6">
        {/* KPI Cards */}
        <GlobalStatsGrid
          plans={filteredPlans}
          scope="company"
          loading={loading}
          withStatusPanel={true}
          targetPercentage={annualTarget}
          dateContext={startMonth === 'Jan' && endMonth === 'Dec' ? `FY ${CURRENT_YEAR}` : (startMonth === endMonth ? startMonth : `${startMonth} - ${endMonth}`)}
          periodLabel={startMonth === 'Jan' && endMonth === 'Dec' ? '' : ` (${startMonth === endMonth ? startMonth : `${startMonth} - ${endMonth}`})`}
          activeFilter={selectedStatus !== 'all' ? (() => {
            // Map status back to card filter key
            const reverseMap = {
              'Achieved': 'achieved',
              'On Progress': 'in-progress',
              'Open': 'open',
              'Not Achieved': 'not-achieved'
            };
            return reverseMap[selectedStatus] || null;
          })() : null}
          onCardClick={(cardType) => {
            // cardType is null when toggling off, or the filter key when toggling on
            if (cardType === null) {
              setSelectedStatus('all');
              return;
            }
            const statusMap = {
              'all': 'all',
              'achieved': 'Achieved',
              'in-progress': 'On Progress',
              'open': 'Open',
              'not-achieved': 'Not Achieved',
              'completion': 'all',
              'verification': 'all'
            };
            const newStatus = statusMap[cardType] || 'all';
            setSelectedStatus(newStatus);
          }}
        />

        {/* Active reason filter chip (from Risk & Bottleneck drill-down) */}
        {selectedReason && (
          <div className="flex items-center gap-2 -mt-2">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 bg-amber-50 border border-amber-200 text-amber-800 text-sm rounded-full">
              <span className="font-medium">Failure reason:</span>
              <span className="font-semibold">{selectedReason}</span>
              <button
                type="button"
                onClick={clearReasonFilter}
                className="ml-1 text-amber-600 hover:text-amber-900"
                aria-label="Clear reason filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          </div>
        )}

        {/* Data Table with Department Column */}
        <DataTable
          data={filteredPlans}
          loading={loading}
          onEdit={handleEdit}
          onDelete={handleDelete}
          onStatusChange={handleStatusChange}
          onCompletionStatusChange={handleCompletionStatusChange}
          onGrade={handleOpenGradeModal}
          onQuickReset={handleQuickReset}
          onRefresh={refetch}
          showDepartmentColumn={true}
          visibleColumns={visibleColumns}
          columnOrder={columnOrder}
          isReadOnly={isExecutive}
          highlightPlanId={highlightPlanId}
          onEditModalClosed={editModalClosedCounter}
        />
      </main>

      <ActionPlanModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditData(null);
          // Signal to DataTable that edit modal closed (for return navigation)
          setEditModalClosedCounter(prev => prev + 1);
        }}
        onSave={handleSave}
        onCarryOver={carryOverPlan}
        editData={editData}
        departmentCode={editData?.department_code}
      />

      <ConfirmationModal
        isOpen={deleteModal.isOpen}
        onClose={() => !deleting && setDeleteModal({ isOpen: false, planId: null, planTitle: '' })}
        onConfirm={confirmDelete}
        title="Delete Action Plan"
        message={`Are you sure you want to delete "${deleteModal.planTitle}"?`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        loading={deleting}
        requireReason={true}
      />

      {/* Export Config Modal */}
      <ExportConfigModal
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
        onExport={handleExportPDF}
        isExporting={exportingPdf}
        recordCount={filteredPlans.length}
        consolidatedCount={consolidatedCount}
        visibleColumnCount={columnOrder.filter(c => visibleColumns[c]).length + 1}
      />

      {/* Admin Grade Modal */}
      <GradeActionPlanModal
        isOpen={gradeModal.isOpen}
        onClose={() => setGradeModal({ isOpen: false, plan: null })}
        onGrade={handleGrade}
        plan={gradeModal.plan}
      />

      {/* Quick Reset Confirmation Modal (Individual Item) */}
      {quickResetItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999] p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
                <RotateCcw className="w-6 h-6 text-orange-600" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-800">Reset This Item?</h3>
                <p className="text-sm text-gray-500">Complete wipe for single item</p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-3 mb-4 border border-gray-200">
              <p className="text-xs text-gray-500 mb-1">Action Plan:</p>
              <p className="text-sm text-gray-800 font-medium line-clamp-2">{quickResetItem.action_plan}</p>
              <div className="flex items-center gap-3 mt-2 text-xs text-gray-500">
                <span>{quickResetItem.department_code}</span>
                <span>•</span>
                <span>{quickResetItem.month}</span>
                <span>•</span>
                <span>Score: {quickResetItem.quality_score}</span>
              </div>
            </div>

            <div className="bg-orange-50 border border-orange-200 rounded-lg p-4 mb-4">
              <p className="text-orange-800 text-sm">
                This will reset the item as if it was never submitted:
              </p>
              <ul className="text-orange-700 text-sm mt-2 space-y-1 list-disc list-inside">
                <li>Remove verification score</li>
                <li>Revert status to "Open"</li>
                <li>Clear admin feedback</li>
                <li>Clear proof of evidence link</li>
                <li>Clear staff remarks</li>
              </ul>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setQuickResetItem(null)}
                disabled={quickResetting}
                className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={confirmQuickReset}
                disabled={quickResetting}
                className="flex-1 px-4 py-2.5 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {quickResetting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RotateCcw className="w-4 h-4" />
                )}
                {quickResetting ? 'Resetting...' : 'Reset Item'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
