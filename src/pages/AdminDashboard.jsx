import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Target, TrendingUp, TrendingDown, CheckCircle2, Trophy, Medal, Award, Calendar,
  X, Users, ChevronDown, ChevronLeft, ChevronRight, AlertTriangle, Star, RotateCcw, Layers, PieChart as PieChartIcon, Activity, Clock
} from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ReferenceArea, ReferenceLine, BarChart, Bar, PieChart, Pie, Cell, LabelList } from 'recharts';
import { useActionPlans } from '../hooks/useActionPlans';
import { useCompanyContext } from '../context/CompanyContext';
import { supabase } from '../lib/supabase';
import { collectAllPicUuids, batchResolveProfiles, getPicKeysForAggregation, getPicDisplayName } from '../utils/picUtils';
import { isVerifiedAchieved } from '../utils/completionUtils';
import { getFailureReason } from '../utils/failureReasonUtils';
import { useDepartments } from '../hooks/useDepartments';
import { useDivisions } from '../hooks/useDivisions';
import PerformanceChart from '../components/dashboard/PerformanceChart';
import StrategyComboChart from '../components/dashboard/StrategyComboChart';
import BottleneckChart from '../components/dashboard/BottleneckChart';
import GlobalStatsGrid from '../components/dashboard/GlobalStatsGrid';
import DashboardExportButton from '../components/dashboard/DashboardExportButton';
import { buildDashboardSnapshot } from '../utils/dashboardSnapshot';
import { Switch } from '../components/ui/switch';
import { Label } from '../components/ui/label';
import { buildStrategyLabeler } from '../utils/strategyUtils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';

const MONTH_MAP = {
  'Jan': 0, 'Feb': 1, 'Mar': 2, 'Apr': 3, 'May': 4, 'Jun': 5,
  'Jul': 6, 'Aug': 7, 'Sep': 8, 'Oct': 9, 'Nov': 10, 'Dec': 11
};
const MONTHS_ORDER = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CURRENT_YEAR = new Date().getFullYear();
const AVAILABLE_YEARS = [CURRENT_YEAR, CURRENT_YEAR - 1, CURRENT_YEAR - 2];
// Sort descending (newest first) for the comparison dropdown
const COMPARISON_YEARS = [2023, 2024, 2025, 2026, 2027, 2028, 2029, 2030].sort((a, b) => b - a);

// Strict quarter-to-month mapping for ReferenceArea (no calculation, just lookup)
const QUARTER_RANGES = {
  Q1: { start: 'Jan', end: 'Mar' },
  Q2: { start: 'Apr', end: 'Jun' },
  Q3: { start: 'Jul', end: 'Sep' },
  Q4: { start: 'Oct', end: 'Dec' },
};

// Helper: Calculate start and end of week (Monday-Sunday) for a given date
function getWeekRange(date) {
  const start = new Date(date);
  const day = start.getDay();
  const diff = start.getDate() - day + (day === 0 ? -6 : 1); // Adjust for Monday start
  start.setDate(diff);
  start.setHours(0, 0, 0, 0);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return { startOfWeek: start, endOfWeek: end };
}

// Helper: Get ISO week number for a date
function getWeekNumber(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

// Helper: Format date as "MMM d" (e.g., "Jan 13")
function formatShortDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Helper: Format date as "MMM d, yyyy" (e.g., "Jan 19, 2026")
function formatFullDate(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function ChartDropdown({ value, onChange, options, label = 'Chart grouping' }) {
  return (
    <div className="relative">
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
        className="appearance-none bg-white border border-gray-200 rounded-lg px-3 py-1.5 pr-8 text-xs text-gray-600 font-medium cursor-pointer hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500">
        {options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500 pointer-events-none" />
    </div>
  );
}

// Sort dropdown for charts
function SortDropdown({ value, onChange }) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Sort order"
        className="appearance-none bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 pr-6 text-xs text-gray-600 cursor-pointer hover:border-gray-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        <option value="high-low">↓ Highest</option>
        <option value="low-high">↑ Lowest</option>
        <option value="a-z">A → Z</option>
      </select>
      <ChevronDown className="absolute right-1.5 top-1/2 -translate-y-1/2 w-3 h-3 text-gray-500 pointer-events-none" />
    </div>
  );
}


export default function AdminDashboard({ onNavigate }) {
  const navigate = useNavigate();
  const { activeCompanyId, activeCompany, companies, isHoldingContext, sandboxCompanyIds } = useCompanyContext();
  const sandboxExcludeKey = sandboxCompanyIds.join(',');
  // When in holding context, pass null to get consolidated data from ALL companies
  const effectiveCompanyId = isHoldingContext ? null : activeCompanyId;
  const { plans, loading, refetch } = useActionPlans(null, effectiveCompanyId, isHoldingContext ? sandboxCompanyIds : []);
  const { departments, nameAt, currentName } = useDepartments(effectiveCompanyId);
  // Holding context spans companies, and divisions are defined per company, so the
  // division breakdown is offered only when a single company is in view.
  const { divisions, hierarchyEnabled } = useDivisions(effectiveCompanyId);
  const canBreakDownByDivision = hierarchyEnabled && divisions.length > 0;

  const [selectedYear, setSelectedYear] = useState(CURRENT_YEAR);
  const [startMonth, setStartMonth] = useState('Jan');
  const [endMonth, setEndMonth] = useState('Dec');
  const [selectedDept, setSelectedDept] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All'); // Category/Priority filter
  const [selectedPeriod, setSelectedPeriod] = useState('FY'); // 'FY', 'Q1', 'Q2', 'Q3', 'Q4', 'Custom'
  const [orgMetric, setOrgMetric] = useState('department_code');
  // Switching to a company without divisions would leave the chart on a dimension that
  // no longer exists, showing one "Department level" bar and nothing else.
  useEffect(() => {
    if (orgMetric === 'division' && !canBreakDownByDivision) setOrgMetric('department_code');
  }, [orgMetric, canBreakDownByDivision]);
  const [stratMetric, setStratMetric] = useState('goal_strategy');
  const [comparisonYear, setComparisonYear] = useState('prev_year');
  const [isCompletionView, setIsCompletionView] = useState(true); // false = Verification Score, true = Completion Rate

  // Weekly Activity Chart state
  const [currentDate, setCurrentDate] = useState(new Date()); // Reference date for week selection
  const [activityViewMode, setActivityViewMode] = useState('dept'); // 'dept' | 'daily'

  // Chart sorting state
  const [orgChartSort, setOrgChartSort] = useState('high-low'); // 'high-low' | 'low-high' | 'a-z'
  const [stratChartSort, setStratChartSort] = useState('high-low');
  const [focusAreaSort, setFocusAreaSort] = useState('high-low');
  const [categorySort, setCategorySort] = useState('high-low');

  // Soft refresh state
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Hybrid data: annual targets and historical stats (monthly)
  const [annualTarget, setAnnualTarget] = useState(null);
  const [historicalStats, setHistoricalStats] = useState([]);
  const [comparisonHistorical, setComparisonHistorical] = useState([]);
  // Audit logs for tracking organic vs admin activity
  const [auditLogs, setAuditLogs] = useState([]);
  // Profile map for resolving pic_ids → display names (for charts)
  const [picProfileMap, setPicProfileMap] = useState(new Map());

  // Calculate comparison year value FIRST (before useEffects that depend on it)
  const comparisonYearValue = useMemo(() => {
    if (comparisonYear === 'none') return null;
    if (comparisonYear === 'prev_year') return selectedYear - 1;
    return parseInt(comparisonYear, 10);
  }, [comparisonYear, selectedYear]);

  // Fetch annual target and historical stats when year or company changes
  useEffect(() => {
    const fetchTargetAndHistory = async () => {
      // HYDRATION GUARD: Don't fetch until company context is resolved
      // (skip guard when in holding context — effectiveCompanyId is intentionally null)
      if (!isHoldingContext && !effectiveCompanyId) {
        setAnnualTarget(null);
        setHistoricalStats([]);
        return;
      }

      // Fetch annual target for selected year (company-scoped)
      let targetQuery = supabase
        .from('annual_targets')
        .select('target_percentage')
        .eq('year', selectedYear);

      if (effectiveCompanyId) {
        targetQuery = targetQuery.eq('company_id', effectiveCompanyId);
      } else if (sandboxCompanyIds.length > 0) {
        // Holding context: exclude sandbox companies from aggregated targets
        targetQuery = targetQuery.not('company_id', 'in', `(${sandboxCompanyIds.join(',')})`);
      }

      const { data: targetData } = await targetQuery.single();
      setAnnualTarget(targetData?.target_percentage || null);

      // Fetch historical stats for selected year (monthly data, company-scoped)
      let histQuery = supabase
        .from('historical_stats')
        .select('*')
        .eq('year', selectedYear);

      if (effectiveCompanyId) {
        histQuery = histQuery.eq('company_id', effectiveCompanyId);
      } else if (sandboxCompanyIds.length > 0) {
        // Holding context: exclude sandbox companies from aggregated stats
        histQuery = histQuery.not('company_id', 'in', `(${sandboxCompanyIds.join(',')})`);
      }

      const { data: histData } = await histQuery;
      setHistoricalStats(histData || []);
    };

    fetchTargetAndHistory();
  }, [selectedYear, effectiveCompanyId, isHoldingContext, sandboxCompanyIds]);

  // Batch-resolve PIC profile names when plans change
  useEffect(() => {
    const resolvePics = async () => {
      const allUuids = collectAllPicUuids(plans);
      if (allUuids.length === 0) {
        setPicProfileMap(new Map());
        return;
      }
      const resolved = await batchResolveProfiles(allUuids);
      setPicProfileMap(resolved);
    };
    if (plans.length > 0) {
      resolvePics();
    } else {
      setPicProfileMap(new Map());
    }
  }, [plans]);

  // Fetch comparison year historical data (company-scoped)
  useEffect(() => {
    const fetchComparisonHistory = async () => {
      if (!comparisonYearValue) {
        setComparisonHistorical([]);
        return;
      }

      // HYDRATION GUARD
      if (!isHoldingContext && !effectiveCompanyId) {
        setComparisonHistorical([]);
        return;
      }

      let query = supabase
        .from('historical_stats')
        .select('*')
        .eq('year', comparisonYearValue);

      if (effectiveCompanyId) {
        query = query.eq('company_id', effectiveCompanyId);
      } else if (sandboxCompanyIds.length > 0) {
        // Holding context: exclude sandbox companies from comparison stats
        query = query.not('company_id', 'in', `(${sandboxCompanyIds.join(',')})`);
      }

      const { data } = await query;
      setComparisonHistorical(data || []);
    };

    fetchComparisonHistory();
  }, [comparisonYearValue, effectiveCompanyId, isHoldingContext, sandboxCompanyIds]);

  // 1. DEFINISI FUNGSI: Buat ini berdiri sendiri (Global dalam component)
  const fetchAuditLogs = async () => {
    // HYDRATION GUARD: Don't fetch until company context resolves
    if (!isHoldingContext && !effectiveCompanyId) {
      setAuditLogs([]);
      return;
    }

    const { startOfWeek, endOfWeek } = getWeekRange(currentDate);

    // FIX: Use audit_logs table directly with profile join to get ACTOR information
    // MULTI-TENANT: join action_plan to filter by company_id
    let query = supabase
      .from('audit_logs')
      .select(`
        id, action_plan_id, change_type, created_at, user_id, description,
        profile:user_id ( full_name, department_code, role ),
        action_plan:action_plan_id ( company_id )
      `)
      .gte('created_at', startOfWeek.toISOString())
      .lte('created_at', endOfWeek.toISOString())
      .order('created_at', { ascending: false });

    const { data, error } = await query;

    if (error) {
      console.error('Error fetching audit logs:', error);
      setAuditLogs([]);
      return;
    }

    // MULTI-TENANT: client-side filter for company_id
    let filteredData = data || [];
    if (effectiveCompanyId) {
      filteredData = filteredData.filter(log =>
        log.action_plan?.company_id === effectiveCompanyId
      );
    } else if (sandboxCompanyIds.length > 0) {
      // Holding context: exclude sandbox companies from consolidated audit logs
      const sandboxSet = new Set(sandboxCompanyIds);
      filteredData = filteredData.filter(log =>
        !sandboxSet.has(log.action_plan?.company_id)
      );
    }

    // SANITIZE & NORMALIZE the data
    const sanitizedLogs = filteredData.map(log => {
      let cleanDescription = log.description || '';
      if (cleanDescription.startsWith('["')) {
        cleanDescription = cleanDescription.replace(/^\["|"\]$/g, '');
      }
      if (cleanDescription.startsWith('[')) {
        try {
          const parsed = JSON.parse(cleanDescription);
          cleanDescription = Array.isArray(parsed) ? parsed.join(', ') : cleanDescription;
        } catch (e) { /* ignore */ }
      }

      return {
        ...log,
        description: cleanDescription,
        timestampDate: new Date(log.created_at),
        localDateKey: new Date(log.created_at).toLocaleDateString('en-CA'),
        // ACTOR INFO: The person who performed the action (not the plan owner)
        user_name: log.profile?.full_name || 'System',
        user_department: log.profile?.department_code,
        user_role: log.profile?.role || 'unknown',
        actor_name: log.profile?.full_name || 'System',
        actor_department: log.profile?.department_code,
        actor_role: log.profile?.role || 'unknown'
      };
    });

    setAuditLogs(sanitizedLogs);
  };

  // 2. USE EFFECT: Panggil fungsi tadi saat tanggal berubah (Load Awal)
  useEffect(() => {
    fetchAuditLogs();
  }, [currentDate, effectiveCompanyId, isHoldingContext, sandboxExcludeKey]);

  // Filter plans by year first, then by date range
  const yearFilteredPlans = useMemo(() => {
    return plans.filter((plan) => (plan.year || CURRENT_YEAR) === selectedYear);
  }, [plans, selectedYear]);

  // Filter by month range
  const dateFilteredPlans = useMemo(() => {
    const startIdx = MONTH_MAP[startMonth] ?? 0;
    const endIdx = MONTH_MAP[endMonth] ?? 11;
    return yearFilteredPlans.filter((plan) => {
      const planMonthIdx = MONTH_MAP[plan.month];
      if (planMonthIdx === undefined) return true;
      return planMonthIdx >= startIdx && planMonthIdx <= endIdx;
    });
  }, [yearFilteredPlans, startMonth, endMonth]);

  // Filter by department and category - exact match when specific values are selected
  // FIX: Use case-insensitive, trimmed comparison to prevent mismatches
  const filteredPlans = useMemo(() => {
    const filtered = dateFilteredPlans.filter((plan) => {
      // Department filter - case-insensitive comparison with trim
      if (selectedDept !== 'All') {
        const planDeptCode = (plan.department_code || '').trim().toUpperCase();
        const filterDeptCode = selectedDept.trim().toUpperCase();
        if (planDeptCode !== filterDeptCode) return false;
      }
      // Category/Priority filter - extract code from full category string
      if (selectedCategory !== 'All') {
        const planCategory = (plan.category || '').toUpperCase();
        const planCategoryCode = planCategory.split(/[\s(]/)[0];
        if (planCategoryCode !== selectedCategory.toUpperCase()) return false;
      }
      return true;
    });

    // DEBUG: Log filtering results when department filter is active
    if (selectedDept !== 'All') {
      console.log('[AdminDashboard] Department Filter Debug:', {
        selectedDept,
        dateFilteredPlansCount: dateFilteredPlans.length,
        filteredPlansCount: filtered.length,
        samplePlanDepts: dateFilteredPlans.slice(0, 5).map(p => p.department_code),
        uniqueDepts: [...new Set(dateFilteredPlans.map(p => p.department_code))]
      });
    }

    return filtered;
  }, [dateFilteredPlans, selectedDept, selectedCategory]);

  // Also filter historical stats by department AND month range
  const filteredHistoricalStats = useMemo(() => {
    const startIdx = MONTH_MAP[startMonth] ?? 0;
    const endIdx = MONTH_MAP[endMonth] ?? 11;

    return historicalStats.filter((h) => {
      // Filter by department - case-insensitive
      if (selectedDept !== 'All') {
        const histDeptCode = (h.department_code || '').trim().toUpperCase();
        const filterDeptCode = selectedDept.trim().toUpperCase();
        if (histDeptCode !== filterDeptCode) return false;
      }
      // Filter by month range (h.month is 1-12, convert to 0-11 for comparison)
      const monthIdx = h.month - 1;
      return monthIdx >= startIdx && monthIdx <= endIdx;
    });
  }, [historicalStats, selectedDept, startMonth, endMonth]);

  // Filter comparison historical stats by department AND month range
  const filteredComparisonHistorical = useMemo(() => {
    const startIdx = MONTH_MAP[startMonth] ?? 0;
    const endIdx = MONTH_MAP[endMonth] ?? 11;

    return comparisonHistorical.filter((h) => {
      // Filter by department - case-insensitive
      if (selectedDept !== 'All') {
        const histDeptCode = (h.department_code || '').trim().toUpperCase();
        const filterDeptCode = selectedDept.trim().toUpperCase();
        if (histDeptCode !== filterDeptCode) return false;
      }
      // Filter by month range (h.month is 1-12, convert to 0-11 for comparison)
      const monthIdx = h.month - 1;
      return monthIdx >= startIdx && monthIdx <= endIdx;
    });
  }, [comparisonHistorical, selectedDept, startMonth, endMonth]);

  // comparisonYearValue is already defined above

  const comparisonPlans = useMemo(() => {
    if (!comparisonYearValue) return [];
    let filtered = plans.filter((plan) => (plan.year || CURRENT_YEAR) === comparisonYearValue);

    // Also apply department filter to comparison plans - case-insensitive
    if (selectedDept !== 'All') {
      const filterDeptCode = selectedDept.trim().toUpperCase();
      filtered = filtered.filter((plan) => {
        const planDeptCode = (plan.department_code || '').trim().toUpperCase();
        return planDeptCode === filterDeptCode;
      });
    }

    return filtered;
  }, [plans, comparisonYearValue, selectedDept]);

  // Get available years from data for dropdown
  const availableYearsInData = useMemo(() => {
    const years = new Set();
    plans.forEach((plan) => years.add(plan.year || CURRENT_YEAR));
    return Array.from(years).sort((a, b) => b - a);
  }, [plans]);

  // Helper: Extract and aggregate failure reasons from action_plans
  const failureAnalysis = useMemo(() => {
    // Filter plans where status === 'Not Achieved'
    const failedPlans = filteredPlans.filter((p) => p.status === 'Not Achieved');

    if (failedPlans.length === 0) {
      return { reasons: [], topBlocker: null, totalFailed: 0 };
    }

    // Read failure reason from gap_category (primary) with legacy remark fallback
    const reasonCounts = {};
    failedPlans.forEach((plan) => {
      const reason = getFailureReason(plan);
      reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
    });

    // Convert to sorted array
    const sortedReasons = Object.entries(reasonCounts)
      .map(([reason, count]) => ({
        reason,
        count,
        percentage: Number(((count / failedPlans.length) * 100).toFixed(1))
      }))
      .sort((a, b) => b.count - a.count);

    // Identify top blocker
    const topBlocker = sortedReasons.length > 0 ? sortedReasons[0] : null;

    return {
      reasons: sortedReasons,
      topBlocker,
      totalFailed: failedPlans.length
    };
  }, [filteredPlans]);

  // Determine if we're in YTD mode (Full Year + Current Year)
  // YTD mode: Only count plans up to current month
  // Period mode: Respect the selected range without YTD cutoff
  const isYTDMode = selectedPeriod === 'FY' && selectedYear === CURRENT_YEAR;

  // Current month index for YTD calculations
  const currentMonthIndex = new Date().getMonth(); // 0 = Jan, 11 = Dec

  // Helper: Generate date context label for chart subtitles
  // Ensures all charts show consistent date range context
  const getDateContextLabel = () => {
    // Case 1: YTD Mode (Full Year + Current Year)
    if (isYTDMode) {
      const currentMonthName = MONTHS_ORDER[currentMonthIndex];
      return `Jan - ${currentMonthName} ${selectedYear} (Year to Date)`;
    }

    // Case 2: Full Year (past year or explicit FY selection)
    if (selectedPeriod === 'FY' && startMonth === 'Jan' && endMonth === 'Dec') {
      return `Jan - Dec ${selectedYear} (Full Year)`;
    }

    // Case 3: Quarter Selection
    if (selectedPeriod === 'Q1') return `Jan - Mar ${selectedYear} (Q1)`;
    if (selectedPeriod === 'Q2') return `Apr - Jun ${selectedYear} (Q2)`;
    if (selectedPeriod === 'Q3') return `Jul - Sep ${selectedYear} (Q3)`;
    if (selectedPeriod === 'Q4') return `Oct - Dec ${selectedYear} (Q4)`;

    // Case 4: Custom Range
    if (startMonth === endMonth) {
      return `Period: ${startMonth} ${selectedYear}`;
    }
    return `${startMonth} - ${endMonth} ${selectedYear}`;
  };

  // Memoize the date context label to avoid recalculation
  const dateContextLabel = useMemo(() => getDateContextLabel(), [
    isYTDMode, selectedPeriod, startMonth, endMonth, selectedYear, currentMonthIndex
  ]);

  // Short date context for KPI card badges (e.g., "YTD", "FY 2026", "Q1")
  const statsDateContext = useMemo(() => {
    if (isYTDMode) return 'YTD';
    if (selectedPeriod === 'Q1') return 'Q1';
    if (selectedPeriod === 'Q2') return 'Q2';
    if (selectedPeriod === 'Q3') return 'Q3';
    if (selectedPeriod === 'Q4') return 'Q4';
    if (selectedPeriod === 'FY') return `FY ${selectedYear}`;
    if (startMonth === endMonth) return startMonth;
    return `${startMonth} - ${endMonth}`;
  }, [isYTDMode, selectedPeriod, startMonth, endMonth, selectedYear]);

  // EFFECTIVE PLANS: Apply YTD filtering for charts when in YTD mode
  // This ensures all charts show data only up to current month when viewing current year full year
  const effectivePlans = useMemo(() => {
    if (!isYTDMode) {
      // Period mode: use filteredPlans as-is (already filtered by selected period)
      return filteredPlans;
    }

    // YTD Mode: Filter to plans due on or before current month
    return filteredPlans.filter(p => {
      const planMonthIndex = MONTH_MAP[p.month];
      if (planMonthIndex === undefined) return true; // Include if month is unknown
      return planMonthIndex <= currentMonthIndex;
    });
  }, [filteredPlans, isYTDMode, currentMonthIndex]);

  // Calculate stats with hybrid data support - uses effectivePlans for YTD consistency
  // FIX: Now includes ALL departments from the departments table, not just those with plans
  const stats = useMemo(() => {
    const total = effectivePlans.length;
    const achieved = effectivePlans.filter((p) => p.status === 'Achieved').length;
    const inProgress = effectivePlans.filter((p) => p.status === 'On Progress').length;
    const pending = effectivePlans.filter((p) => p.status === 'Open').length;
    const notAchieved = effectivePlans.filter((p) => p.status === 'Not Achieved').length;

    // Build department stats from real data - include both completion and score
    // FIX: Normalize department codes to uppercase for consistent matching
    const deptMap = {};
    effectivePlans.forEach((plan) => {
      const deptKey = (plan.department_code || '').trim().toUpperCase();
      if (!deptMap[deptKey]) deptMap[deptKey] = { total: 0, achieved: 0, scores: [] };
      deptMap[deptKey].total++;
      // Completion counts only admin-verified achievements (status Achieved AND scored)
      if (isVerifiedAchieved(plan)) deptMap[deptKey].achieved++;
      // Track quality scores for graded items
      if (plan.submission_status === 'submitted' && plan.quality_score != null) {
        deptMap[deptKey].scores.push(plan.quality_score);
      }
    });

    // Build historical data map for departments without real data
    // FIX: Normalize department codes to uppercase for consistent matching
    const historicalByDept = {};
    filteredHistoricalStats.forEach((hist) => {
      const histKey = (hist.department_code || '').trim().toUpperCase();
      if (!historicalByDept[histKey]) {
        historicalByDept[histKey] = { sum: 0, count: 0 };
      }
      historicalByDept[histKey].sum += hist.completion_rate;
      historicalByDept[histKey].count++;
    });

    // Units come from the plans and the historical stats, not from the departments that are
    // active today: a unit retired mid-year still owns the months it worked, and dropping it
    // from the leaderboard while its plans stay in the totals makes the two disagree.
    const MONTH_SEQUENCE = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const activePeriodOf = (code) => {
      const rows = effectivePlans.filter((plan) => (plan.department_code || '').trim().toUpperCase() === code);
      const present = MONTH_SEQUENCE.filter((month) => rows.some((row) => row.month === month));
      if (present.length === 0) return '';
      return present[0] === present[present.length - 1] ? present[0] : `${present[0]}–${present[present.length - 1]}`;
    };

    const departmentName = (code) => departments.find((dept) => dept.code.trim().toUpperCase() === code)?.name || code;
    const reportedCodes = [...new Set([
      ...departments.map((dept) => dept.code.trim().toUpperCase()),
      ...Object.keys(deptMap),
      ...Object.keys(historicalByDept),
    ])].filter(Boolean).sort();

    const byDepartment = reportedCodes.map((dept) => ({ code: dept, name: departmentName(dept) })).map((dept) => {
      const code = dept.code;
      const normalizedCode = code.trim().toUpperCase();
      const s = deptMap[normalizedCode];
      const histData = historicalByDept[normalizedCode];

      if (s) {
        // Department has real plan data
        const completion = s.total > 0 ? Number(((s.achieved / s.total) * 100).toFixed(1)) : 0;
        const score = s.scores.length > 0 ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(1)) : 0;
        return {
          code,
          name: code,
          activePeriod: activePeriodOf(normalizedCode),
          total: s.total,
          achieved: s.achieved,
          completion,
          score,
          rate: isCompletionView ? completion : score,
          graded: s.scores.length,
          isHistorical: false,
        };
      } else if (histData) {
        // Department has historical data but no current plans
        const completion = Number((histData.sum / histData.count).toFixed(1));
        return {
          code,
          name: code,
          activePeriod: '',
          total: 0,
          achieved: 0,
          completion,
          score: 0,
          rate: isCompletionView ? completion : 0,
          graded: 0,
          isHistorical: true,
        };
      } else {
        // Department has NO plans and NO historical data (empty department)
        return {
          code,
          name: code,
          total: 0,
          achieved: 0,
          completion: 0,
          score: 0,
          rate: 0,
          graded: 0,
          isHistorical: false,
          isEmpty: true, // Flag to identify empty departments in UI
        };
      }
    });

    // Sort by rate descending (rate is already dynamic based on isCompletionView)
    // Empty departments (0 plans) will naturally fall to the bottom
    byDepartment.sort((a, b) => b.rate - a.rate);

    // Calculate overdue count (status != 'Achieved' AND month < current month)
    const overdue = effectivePlans.filter((p) => {
      if (p.status === 'Achieved') return false;
      const monthIndex = MONTH_MAP[p.month];
      if (monthIndex === undefined) return false;
      return monthIndex < currentMonthIndex;
    }).length;

    return { total, achieved, inProgress, pending, notAchieved, byDepartment, overdue };
  }, [effectivePlans, filteredHistoricalStats, isCompletionView, currentMonthIndex, departments]);

  // Dynamic period label for UI display
  const periodLabel = useMemo(() => {
    // Specific period selected (Q1, Q2, etc. or custom range)
    if (selectedPeriod !== 'FY') {
      if (startMonth === endMonth) {
        return `${startMonth} ${selectedYear}`;
      }
      return `${startMonth} - ${endMonth} ${selectedYear}`;
    }

    // Full Year mode
    if (isYTDMode) {
      const currentMonthName = MONTHS_ORDER[currentMonthIndex];
      return `Jan - ${currentMonthName} ${selectedYear} (YTD)`;
    }

    // Past year - full year
    return `Full Year ${selectedYear}`;
  }, [selectedPeriod, selectedYear, startMonth, endMonth, isYTDMode, currentMonthIndex]);

  // Verification Score and Action Plan Completion stats
  // Uses effectivePlans which already has YTD filtering applied
  const qualityStats = useMemo(() => {
    const currentYear = new Date().getFullYear();

    // --- 1. COMPLETION RATE (verified achievements only) ---
    const achieved = effectivePlans.filter(isVerifiedAchieved).length;
    const statsTotal = effectivePlans.length;
    let completionRate = statsTotal > 0
      ? Number(((achieved / statsTotal) * 100).toFixed(1))
      : 0;

    // --- 2. QUALITY SCORE ---
    const gradedItems = effectivePlans.filter(p =>
      p.submission_status === 'submitted' && p.quality_score != null
    );
    let qualityScore = gradedItems.length > 0
      ? Number((gradedItems.reduce((sum, p) => sum + p.quality_score, 0) / gradedItems.length).toFixed(1))
      : null;
    let gradedCount = gradedItems.length;

    // --- 3. HISTORICAL FALLBACK (From database historical_stats table) ---
    // When no real data exists AND viewing a past year, calculate from fetched historical_stats
    // NOTE: Quality Score system did not exist prior to 2026, so NO score data for past years
    if (statsTotal === 0 && selectedYear < currentYear && filteredHistoricalStats.length > 0) {
      // Calculate company-wide average completion rate from historical_stats
      const avgCompletion = filteredHistoricalStats.reduce((sum, h) => sum + h.completion_rate, 0) / filteredHistoricalStats.length;
      completionRate = Number(avgCompletion.toFixed(1));
      // qualityScore remains null for historical years (displays as "—" in UI)
    }

    return {
      completionRate, // Will use database historical_stats for historical years
      qualityScore,   // Will be null for historical years (no score system existed)
      gradedCount,
      achievedCount: achieved,
      ytdTotal: statsTotal,
      isYTD: isYTDMode && statsTotal > 0 // Flag to show (YTD) label in UI
    };
  }, [effectivePlans, selectedYear, filteredHistoricalStats, isYTDMode]);

  // Helper: Find department with most items of a given status (for KPI drill-down)
  const getDeptWithMostStatus = useMemo(() => {
    return (status) => {
      const deptCounts = {};
      filteredPlans.forEach((plan) => {
        if (status === 'all' || plan.status === status) {
          deptCounts[plan.department_code] = (deptCounts[plan.department_code] || 0) + 1;
        }
      });

      let maxDept = null;
      let maxCount = 0;
      Object.entries(deptCounts).forEach(([dept, count]) => {
        if (count > maxCount) {
          maxDept = dept;
          maxCount = count;
        }
      });

      return maxDept;
    };
  }, [filteredPlans]);

  // YoY Line Chart Data with dynamic comparison and historical fallback
  // Supports both Completion Rate and Verification Score metrics
  const yoyChartData = useMemo(() => {
    // Build current year data from real plans (already filtered by dept search)
    const currentYearMap = {};
    filteredPlans.forEach((plan) => {
      const month = plan.month;
      if (!currentYearMap[month]) currentYearMap[month] = { total: 0, achieved: 0, scores: [] };
      currentYearMap[month].total++;
      if (isVerifiedAchieved(plan)) currentYearMap[month].achieved++;
      // Track quality scores for graded items
      if (plan.submission_status === 'submitted' && plan.quality_score != null) {
        currentYearMap[month].scores.push(plan.quality_score);
      }
    });

    // Build comparison year data from real plans (already filtered by dept search)
    const comparisonMap = {};
    comparisonPlans.forEach((plan) => {
      const month = plan.month;
      if (!comparisonMap[month]) comparisonMap[month] = { total: 0, achieved: 0, scores: [] };
      comparisonMap[month].total++;
      if (isVerifiedAchieved(plan)) comparisonMap[month].achieved++;
      // Track quality scores for graded items
      if (plan.submission_status === 'submitted' && plan.quality_score != null) {
        comparisonMap[month].scores.push(plan.quality_score);
      }
    });

    // Build historical data maps (month number to rate) - using filtered historical stats
    const historicalMap = {};
    filteredHistoricalStats.forEach((h) => {
      const monthName = MONTHS_ORDER[h.month - 1];
      if (!historicalMap[monthName]) {
        historicalMap[monthName] = { sum: 0, count: 0 };
      }
      historicalMap[monthName].sum += h.completion_rate;
      historicalMap[monthName].count++;
    });

    const compHistoricalMap = {};
    filteredComparisonHistorical.forEach((h) => {
      const monthName = MONTHS_ORDER[h.month - 1];
      if (!compHistoricalMap[monthName]) {
        compHistoricalMap[monthName] = { sum: 0, count: 0 };
      }
      compHistoricalMap[monthName].sum += h.completion_rate;
      compHistoricalMap[monthName].count++;
    });

    const chartData = MONTHS_ORDER.map((month) => {
      const curr = currentYearMap[month];
      const comp = comparisonMap[month];

      // COMPLETION RATE: Use real data if available, otherwise fall back to historical
      let mainCompletion = null;
      if (curr && curr.total > 0) {
        mainCompletion = Number(((curr.achieved / curr.total) * 100).toFixed(1));
      } else if (historicalMap[month]) {
        mainCompletion = Number((historicalMap[month].sum / historicalMap[month].count).toFixed(1));
      }

      let compareCompletion = null;
      if (comp && comp.total > 0) {
        compareCompletion = Number(((comp.achieved / comp.total) * 100).toFixed(1));
      } else if (compHistoricalMap[month]) {
        compareCompletion = Number((compHistoricalMap[month].sum / compHistoricalMap[month].count).toFixed(1));
      }

      // QUALITY SCORE: Only from real data (no historical quality scores exist pre-2026)
      let mainScore = null;
      if (curr && curr.scores.length > 0) {
        mainScore = Number((curr.scores.reduce((a, b) => a + b, 0) / curr.scores.length).toFixed(1));
      }

      let compareScore = null;
      if (comp && comp.scores.length > 0) {
        compareScore = Number((comp.scores.reduce((a, b) => a + b, 0) / comp.scores.length).toFixed(1));
      }

      return {
        month,
        // Completion Rate values
        main_completion: mainCompletion,
        compare_completion: compareCompletion,
        // Quality Score values
        main_score: mainScore,
        compare_score: compareScore,
        // Legacy keys for backward compatibility (will be removed after chart update)
        main_value: mainCompletion,
        compare_value: compareCompletion,
      };
    });

    // ZERO-FILL FALLBACK: If all values are null, ensure skeleton data for X-axis and target line
    const hasAnyData = chartData.some(d =>
      d.main_completion !== null || d.compare_completion !== null ||
      d.main_score !== null || d.compare_score !== null
    );

    if (!hasAnyData) {
      // Return skeleton data with 0 values to ensure chart renders with X-axis and target line
      return MONTHS_ORDER.map(month => ({
        month,
        main_completion: 0,
        compare_completion: null,
        main_score: 0,
        compare_score: null,
        main_value: 0,
        compare_value: null,
      }));
    }

    return chartData;
  }, [filteredPlans, comparisonPlans, filteredHistoricalStats, filteredComparisonHistorical]);

  // Check if we have any comparison data (real or historical)
  const hasComparisonData = comparisonPlans.length > 0 || filteredComparisonHistorical.length > 0;
  const comparisonLabel = comparisonYearValue ? `${comparisonYearValue}` : null;

  // Calculate highlight range for ReferenceArea using month range
  const highlightRange = useMemo(() => {
    // If full year selected (Jan-Dec), no highlight needed
    if (startMonth === 'Jan' && endMonth === 'Dec') return null;
    return { x1: startMonth, x2: endMonth };
  }, [startMonth, endMonth]);

  // Org Chart Data - with historical fallback - Now includes both completion and score
  // Uses effectivePlans to respect YTD filtering
  const divisionById = useMemo(() => new Map(divisions.map((division) => [division.id, division])), [divisions]);

  const orgChartData = useMemo(() => {
    // If we have real plans, use them
    if (effectivePlans.length > 0) {
      const dataMap = {};

      const addToDataMap = (key, plan) => {
        const shortName = key.length > 20 ? key.substring(0, 17) + '...' : key;
        if (!dataMap[shortName]) dataMap[shortName] = { total: 0, achieved: 0, scores: [], fullName: orgMetric === 'department_code' ? getDeptName(key) : key };
        dataMap[shortName].total++;
        if (isVerifiedAchieved(plan)) dataMap[shortName].achieved++;
        // Track quality scores for graded items
        if (plan.submission_status === 'submitted' && plan.quality_score != null) {
          dataMap[shortName].scores.push(plan.quality_score);
        }
      };

      effectivePlans.forEach((plan) => {
        if (orgMetric === 'department_code') {
          // Department view: single key per plan
          addToDataMap(plan.department_code || 'Unknown', plan);
        } else if (orgMetric === 'division') {
          // Division view: one key per plan, prefixed with its department so two
          // departments that both name a division "OPS" stay separate bars.
          const division = plan.division_id ? divisionById.get(plan.division_id) : null;
          addToDataMap(division ? `${division.department_code} > ${division.code}` : 'Department level', plan);
        } else {
          // PIC view: flatten multi-PIC — credit ALL assigned PICs
          const picKeys = getPicKeysForAggregation(plan, picProfileMap);
          picKeys.forEach(key => addToDataMap(key, plan));
        }
      });

      return Object.entries(dataMap).map(([name, s]) => ({
        name,
        fullName: s.fullName,
        // Score metric
        score: s.scores.length > 0 ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(1)) : 0,
        // Completion metric
        completion: s.total > 0 ? Number(((s.achieved / s.total) * 100).toFixed(1)) : 0,
        // Rate is dynamic based on isCompletionView
        rate: isCompletionView
          ? (s.total > 0 ? Number(((s.achieved / s.total) * 100).toFixed(1)) : 0)
          : (s.scores.length > 0 ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(1)) : 0),
        total: s.total,
        achieved: s.achieved,
        graded: s.scores.length
      })).sort((a, b) => b.rate - a.rate);
    }

    // Fallback to filtered historical stats (only for department view, not PIC)
    if (orgMetric === 'department_code' && filteredHistoricalStats.length > 0) {
      // Calculate average completion rate per department from monthly data
      const deptAvgMap = {};
      filteredHistoricalStats.forEach((h) => {
        if (!deptAvgMap[h.department_code]) {
          deptAvgMap[h.department_code] = { sum: 0, count: 0 };
        }
        deptAvgMap[h.department_code].sum += h.completion_rate;
        deptAvgMap[h.department_code].count++;
      });

      return Object.entries(deptAvgMap).map(([code, data]) => ({
        name: code,
        fullName: getDeptName(code),
        completion: Number((data.sum / data.count).toFixed(1)),
        score: 0, // No score data for historical
        rate: isCompletionView ? Number((data.sum / data.count).toFixed(1)) : 0,
        total: 0,
        achieved: 0,
        graded: 0,
        isHistorical: true,
      })).sort((a, b) => b.rate - a.rate);
    }

    return [];
  }, [effectivePlans, orgMetric, filteredHistoricalStats, isCompletionView, picProfileMap, divisionById]);

  // Strategy Chart Data - Now includes both completion and score
  // Uses effectivePlans to respect YTD filtering
  const stratChartData = useMemo(() => {
    const dataMap = {};
    const strategyOf = buildStrategyLabeler(effectivePlans);
    effectivePlans.forEach((plan) => {
      // Key by the full label: keying by the truncated name merged different strategies
      const key = stratMetric === 'goal_strategy' ? strategyOf(plan) : (plan.report_format?.trim() || 'No Format');
      if (!dataMap[key]) dataMap[key] = { total: 0, achieved: 0, scores: [], fullName: key };
      dataMap[key].total++;
      if (isVerifiedAchieved(plan)) dataMap[key].achieved++;
      // Track quality scores for graded items
      if (plan.submission_status === 'submitted' && plan.quality_score != null) {
        dataMap[key].scores.push(plan.quality_score);
      }
    });
    return Object.values(dataMap).map((s) => ({
      name: s.fullName.length > 20 ? s.fullName.substring(0, 17) + '...' : s.fullName,
      fullName: s.fullName,
      // Score metric
      score: s.scores.length > 0 ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(1)) : 0,
      // Completion metric
      completion: s.total > 0 ? Number(((s.achieved / s.total) * 100).toFixed(1)) : 0,
      // Rate is dynamic based on isCompletionView
      rate: isCompletionView
        ? (s.total > 0 ? Number(((s.achieved / s.total) * 100).toFixed(1)) : 0)
        : (s.scores.length > 0 ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(1)) : 0),
      total: s.total,
      achieved: s.achieved,
      graded: s.scores.length
    })).sort((a, b) => b.rate - a.rate);
  }, [effectivePlans, stratMetric, isCompletionView]);

  // Strategic Performance Stats - Focus Area and Category (Performance-based, not just volume)
  // Uses effectivePlans to respect YTD filtering
  const focusAreaStats = useMemo(() => {
    const areaMap = {};
    effectivePlans.forEach((plan) => {
      const area = plan.area_focus?.trim() || 'Unspecified';
      if (!areaMap[area]) areaMap[area] = { total: 0, achieved: 0, scores: [] };
      areaMap[area].total++;
      if (isVerifiedAchieved(plan)) areaMap[area].achieved++;
      if (plan.submission_status === 'submitted' && plan.quality_score != null) {
        areaMap[area].scores.push(plan.quality_score);
      }
    });

    // Convert to array with performance metrics
    const sorted = Object.entries(areaMap)
      .map(([name, data]) => ({
        name: name.length > 28 ? name.substring(0, 25) + '...' : name,
        fullName: name,
        volume: data.total,
        achieved: data.achieved,
        completionRate: data.total > 0 ? Number(((data.achieved / data.total) * 100).toFixed(1)) : 0,
        avgScore: data.scores.length > 0 ? Number((data.scores.reduce((a, b) => a + b, 0) / data.scores.length).toFixed(1)) : null,
        graded: data.scores.length,
        // Dynamic rate based on view mode
        rate: isCompletionView
          ? (data.total > 0 ? Number(((data.achieved / data.total) * 100).toFixed(1)) : 0)
          : (data.scores.length > 0 ? Number((data.scores.reduce((a, b) => a + b, 0) / data.scores.length).toFixed(1)) : 0)
      }))
      .sort((a, b) => b.rate - a.rate); // Sort by performance, not volume

    // Take top 7 items
    return sorted.slice(0, 7);
  }, [effectivePlans, isCompletionView]);

  // Category/Priority Performance Stats
  const CATEGORY_COLORS = {
    'UH': '#e11d48', // Rose-600 (Ultra High)
    'H': '#f97316',  // Orange-500 (High)
    'M': '#3b82f6',  // Blue-500 (Medium)
    'L': '#64748b',  // Slate-500 (Low)
    'Unspecified': '#d1d5db' // Gray-300
  };

  const categoryStats = useMemo(() => {
    const catMap = {};
    effectivePlans.forEach((plan) => {
      // Extract category code from full string (e.g., "UH (Ultra High)" -> "UH")
      const rawCat = (plan.category || '').toUpperCase().trim();
      const cat = rawCat.split(/[\s(]/)[0] || 'Unspecified';

      if (!catMap[cat]) catMap[cat] = { total: 0, achieved: 0, scores: [] };
      catMap[cat].total++;
      if (isVerifiedAchieved(plan)) catMap[cat].achieved++;
      if (plan.submission_status === 'submitted' && plan.quality_score != null) {
        catMap[cat].scores.push(plan.quality_score);
      }
    });

    // Define priority order (UH at top, L at bottom)
    const priorityOrder = ['UH', 'H', 'M', 'L', 'UNSPECIFIED'];

    return priorityOrder
      .filter(cat => catMap[cat] && catMap[cat].total > 0)
      .map(cat => {
        const data = catMap[cat];
        const displayName = cat === 'UH' ? 'Ultra High' : cat === 'H' ? 'High' : cat === 'M' ? 'Medium' : cat === 'L' ? 'Low' : 'Unspecified';
        return {
          name: displayName,
          shortName: cat,
          volume: data.total,
          achieved: data.achieved,
          completionRate: data.total > 0 ? Number(((data.achieved / data.total) * 100).toFixed(1)) : 0,
          avgScore: data.scores.length > 0 ? Number((data.scores.reduce((a, b) => a + b, 0) / data.scores.length).toFixed(1)) : null,
          graded: data.scores.length,
          color: CATEGORY_COLORS[cat] || '#d1d5db',
          // Dynamic rate based on view mode
          rate: isCompletionView
            ? (data.total > 0 ? Number(((data.achieved / data.total) * 100).toFixed(1)) : 0)
            : (data.scores.length > 0 ? Number((data.scores.reduce((a, b) => a + b, 0) / data.scores.length).toFixed(1)) : 0)
        };
      });
  }, [effectivePlans, isCompletionView]);

  // Check if viewing historical year with no real data
  const isHistoricalView = effectivePlans.length === 0 && filteredHistoricalStats.length > 0;

  // Weekly Activity Pulse - Track ORGANIC team updates for selected week
  // BLACKLIST APPROACH: Only hide specific admin maintenance actions
  // ALLOW: SUBMIT (monthly milestones), UPDATE, GRADE, CREATE, STATUS_CHANGE
  // HIDE: IMPORT (data entry noise), RESET (admin corrections), DELETE (cleanup)
  const weeklyActivityData = useMemo(() => {
    const { startOfWeek, endOfWeek } = getWeekRange(currentDate);

    // BLACKLIST: Specific actions to HIDE (admin maintenance only)
    // We DO NOT filter out 'BULK' generically - 'BULK_SUBMIT' is valid team work!
    const BLACKLIST_ACTIONS = ['IMPORT', 'RESET', 'DELETE', 'RESTORE'];

    // ─── GHOST MODE ─────────────────────────────────────────────
    // ADMIN ROLES: Exclude these from BOTH chart statistics AND Latest Updates feed.
    // holding_admin interventions (typo fixes, maintenance) must NOT inflate
    // department operational KPIs. Raw data remains in audit_logs for auditors.
    const GHOST_ROLES = ['admin', 'holding_admin', 'super_admin'];

    // Filter audit logs - BLACKLIST approach (everything NOT on blacklist is shown)
    // Then GHOST MODE: exclude admin/holding_admin actors from operational metrics
    const organicLogs = auditLogs.filter(log => {
      const changeType = (log.change_type || '').toUpperCase();
      const description = (log.description || '').toUpperCase();
      const combinedText = `${changeType} ${description}`;

      // Exclude actions on the blacklist (check both change_type AND description)
      if (BLACKLIST_ACTIONS.some(blocked => combinedText.includes(blocked))) return false;

      // GHOST MODE: Exclude admin/holding_admin actors from operational metrics
      // Their edits are administrative noise, not department output
      const actorRole = (log.actor_role || '').toLowerCase();
      if (GHOST_ROLES.includes(actorRole)) return false;

      // EVERYTHING ELSE is a valid "pulse" from organic team activity:
      // - SUBMIT (manual or bulk monthly submission milestone)
      // - STATUS_UPDATE, STATUS_CHANGE
      // - CREATE, UPDATE
      // - APPROVED, GRADED
      // - MARKED_READY, SUBMITTED_FOR_REVIEW
      return true;
    });

    // CHART LOGS: organicLogs already excludes GHOST_ROLES, so chartLogs = organicLogs
    // (kept as separate variable for backward compatibility with chart/stats code below)
    const chartLogs = organicLogs;

    // Create a set of action plan IDs with organic activity this week
    const organicPlanIds = new Set(organicLogs.map(log => log.action_plan_id));

    // Filter plans that have organic activity this week
    // Also filter by date range for backwards compatibility (in case audit logs incomplete)
    const weekPlans = filteredPlans.filter(p => {
      // Primary check: has organic audit log entry
      if (organicPlanIds.has(p.id)) return true;

      // Fallback: use updated_at but exclude if no audit log (likely bulk action)
      // Only include if no audit logs for this plan exist in the week (legacy data)
      if (!p.updated_at) return false;
      const updateDate = new Date(p.updated_at);
      const isInWeek = updateDate >= startOfWeek && updateDate <= endOfWeek;

      // If there are audit logs but this plan has none, it means no activity
      if (auditLogs.length > 0 && !organicPlanIds.has(p.id)) return false;

      return isInWeek;
    });

    let chartData;

    if (activityViewMode === 'dept') {
      // Group by department - count organic activity per dept
      const deptActivity = {};

      // Use chartLogs (excludes admin actions) for accurate department activity
      // This ensures activities on plans hidden by filters still appear in the Pulse
      chartLogs.forEach(log => {
        const plan = plans.find(p => p.id === log.action_plan_id);
        // If plan not found (maybe deleted?), still count it under 'General'
        const dept = plan?.department_code || 'General';
        deptActivity[dept] = (deptActivity[dept] || 0) + 1;
      });

      // Convert to chart data and sort by activity count
      chartData = Object.entries(deptActivity)
        .map(([name, value]) => ({
          name,
          value,
          fill: value >= 10 ? '#059669' : value >= 5 ? '#3b82f6' : value > 0 ? '#f59e0b' : '#d1d5db'
        }))
        .sort((a, b) => b.value - a.value);
    } else {
      // Group by day of week (daily trend view)
      const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
      const dayActivity = { Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0, Sun: 0 };

      // Use chartLogs (excludes admin actions) for accurate daily breakdown
      chartLogs.forEach(log => {
        const logDate = new Date(log.created_at);
        const dayIndex = (logDate.getDay() + 6) % 7; // Convert to Mon=0
        const dayName = dayNames[dayIndex];
        dayActivity[dayName]++;
      });

      chartData = dayNames.map(day => ({
        name: day,
        value: dayActivity[day],
        fill: dayActivity[day] >= 10 ? '#059669' : dayActivity[day] >= 5 ? '#3b82f6' : dayActivity[day] > 0 ? '#f59e0b' : '#d1d5db'
      }));
    }

    // Get top 10 most recent ORGANIC updates for the feed
    // Each log entry = one distinct event (multiple edits to same plan = multiple entries)
    const recentUpdates = organicLogs
      .slice(0, 15) // Take first 15 logs (already sorted by created_at desc)
      .map(log => {
        const plan = plans.find(p => p.id === log.action_plan_id);

        // Determine ownership context for better messaging
        const actorName = log.actor_name || 'System';
        const planOwner = plan ? getPicDisplayName(plan, picProfileMap) : 'Unknown';
        const isSelfEdit = actorName === planOwner;

        return {
          // Include log details - EACH LOG IS A UNIQUE EVENT
          logId: log.id,
          changeType: log.change_type,
          description: log.description,
          timestamp: log.created_at,
          // Include plan details if matched (for department, PIC info)
          planId: log.action_plan_id,
          plan: plan || null,
          departmentCode: plan?.department_code || log.actor_department || 'N/A',
          // FIX: Use ACTOR name (who performed the action) instead of PIC (plan owner)
          // This ensures "Hanung changed status" not "Yulia changed status" when admin edits
          actor: actorName,
          planOwner: planOwner,
          isSelfEdit: isSelfEdit,
          actionPlanTitle: plan?.action_plan?.substring(0, 50) || log.description?.substring(0, 50) || 'Activity'
        };
      })
      .slice(0, 10); // Take top 10 unique events

    // Count total organic activity (excludes admin actions)
    const totalOrganicUpdates = chartLogs.length;

    return {
      chartData,
      recentUpdates,
      totalUpdates: totalOrganicUpdates,
      activeDepts: new Set(chartLogs.map(log => {
        const plan = plans.find(p => p.id === log.action_plan_id);
        return plan?.department_code || 'General';
      }).filter(Boolean)).size,
      startOfWeek,
      endOfWeek
    };
  }, [plans, currentDate, activityViewMode, auditLogs]);

  // Helper: Format relative time (e.g., "2 hours ago")
  const formatRelativeTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  // Helper: Generate contextual description with ownership context
  // Shows "Hanung updated Yulia's plan" vs "Hanung updated their own plan"
  const getContextualDescription = (update) => {
    const { actor, planOwner, isSelfEdit, description, changeType } = update;

    // Parse the original description to extract the action
    let action = description;

    // Try to extract a cleaner action from common patterns
    if (description.includes('Changed status from')) {
      const match = description.match(/Changed status from ['"](.+?)['"] to ['"](.+?)['"]/);
      if (match) {
        action = `changed status to ${match[2]}`;
      }
    } else if (description.includes('changed status to')) {
      const match = description.match(/changed status to ['"]?(.+?)['"]?$/i);
      if (match) {
        action = `changed status to ${match[1]}`;
      }
    } else if (changeType === 'SUBMITTED_FOR_REVIEW') {
      action = 'submitted plan for review';
    } else if (changeType === 'MARKED_READY') {
      action = 'marked plan ready for review';
    } else if (changeType === 'APPROVED') {
      action = 'approved and graded plan';
    } else if (changeType === 'REJECTED') {
      action = 'rejected plan';
    } else if (changeType === 'REVISION_REQUESTED') {
      action = 'requested revision';
    } else if (changeType === 'CREATED') {
      action = 'created plan';
    } else if (changeType === 'DELETED') {
      action = 'deleted plan';
    } else if (description.includes('Updated')) {
      action = 'updated plan';
    }

    // Build contextual message
    if (isSelfEdit) {
      return `${action} (own plan)`;
    } else {
      return `${action} (${planOwner}'s plan)`;
    }
  };

  // Leaderboard is now just the stats.byDepartment (filtering is done at the data level)
  const filteredLeaderboard = stats.byDepartment;

  // Charts are drawn for the selected period, so a unit renamed mid-year keeps the name
  // it held during the months being shown rather than the one it carries today.
  function getDeptName(code) {
    const sample = effectivePlans.find((plan) => plan.department_code === code);
    return nameAt(code, sample?.year, sample?.month);
  }
  const getRankIcon = (index) => {
    if (index === 0) return <Trophy className="w-5 h-5 text-yellow-500" />;
    if (index === 1) return <Medal className="w-5 h-5 text-gray-500" />;
    if (index === 2) return <Award className="w-5 h-5 text-amber-600" />;
    return <span className="w-5 h-5 flex items-center justify-center text-gray-500 font-medium">{index + 1}</span>;
  };

  const hasActiveFilters = (startMonth !== 'Jan' || endMonth !== 'Dec') || selectedDept !== 'All' || selectedCategory !== 'All' || selectedYear !== CURRENT_YEAR || selectedPeriod !== 'FY';
  const clearDateFilters = () => { setStartMonth('Jan'); setEndMonth('Dec'); setSelectedPeriod('FY'); };
  const clearDeptFilter = () => { setSelectedDept('All'); };
  const clearCategoryFilter = () => { setSelectedCategory('All'); };

  // Reset all filters to default state
  const resetFilters = () => {
    setSelectedYear(CURRENT_YEAR);
    setSelectedDept('All');
    setSelectedCategory('All');
    setSelectedPeriod('FY');
    setStartMonth('Jan');
    setEndMonth('Dec');
  };

  // 3. REFRESH HANDLER: Panggil ulang data Action Plan DAN Audit Logs
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      // Gunakan Promise.all agar kedua data ditarik bersamaan (Paralel)
      await Promise.all([
        refetch(),       // 1. Ambil data Tabel Utama (dari useActionPlans)
        fetchAuditLogs() // 2. Ambil data Pulse/Log (fungsi yang baru kita perbaiki)
      ]);

      // Delay kecil untuk efek visual loading
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error("Refresh failed", error);
    } finally {
      setIsRefreshing(false);
    }
  };

  // Period change handler - updates month range based on selection
  const handlePeriodChange = (period) => {
    setSelectedPeriod(period);
    if (period === 'FY') {
      setStartMonth('Jan');
      setEndMonth('Dec');
    } else if (period === 'Q1') {
      setStartMonth('Jan');
      setEndMonth('Mar');
    } else if (period === 'Q2') {
      setStartMonth('Apr');
      setEndMonth('Jun');
    } else if (period === 'Q3') {
      setStartMonth('Jul');
      setEndMonth('Sep');
    } else if (period === 'Q4') {
      setStartMonth('Oct');
      setEndMonth('Dec');
    }
    // 'Custom' - don't change months, let user pick manually
  };

  // Week navigation handlers for Activity Chart
  const handlePrevWeek = () => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setDate(newDate.getDate() - 7);
      return newDate;
    });
  };

  const handleNextWeek = () => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      newDate.setDate(newDate.getDate() + 7);
      return newDate;
    });
  };

  const getDateRangeLabel = () => {
    if (startMonth === 'Jan' && endMonth === 'Dec') return 'Full Year';
    if (startMonth === endMonth) return startMonth;
    return `${startMonth} – ${endMonth}`;
  };

  // Helper: Sort chart data by different criteria
  const sortChartData = (data, sortMode) => {
    const sorted = [...data]; // Copy array to avoid mutations
    switch (sortMode) {
      case 'high-low':
        return sorted.sort((a, b) => b.rate - a.rate);
      case 'low-high':
        return sorted.sort((a, b) => a.rate - b.rate);
      case 'a-z':
        return sorted.sort((a, b) => (a.fullName || a.name).localeCompare(b.fullName || b.name));
      default:
        return sorted;
    }
  };

  // Apply sorting to chart data
  const sortedOrgChartData = useMemo(() => sortChartData(orgChartData, orgChartSort), [orgChartData, orgChartSort]);
  const sortedStratChartData = useMemo(() => sortChartData(stratChartData, stratChartSort), [stratChartData, stratChartSort]);
  const sortedFocusAreaStats = useMemo(() => sortChartData(focusAreaStats, focusAreaSort), [focusAreaStats, focusAreaSort]);
  const sortedCategoryStats = useMemo(() => sortChartData(categoryStats, categorySort), [categoryStats, categorySort]);

  // Dynamic titles based on isCompletionView toggle
  const activeMetricLabel = isCompletionView ? 'Completion Rate' : 'Verification Score';
  // Everything on this dashboard for the selected period, for Export as JSON and Copy for AI.
  // Built on click rather than per render: it walks every plan in view.
  const buildExportSnapshot = () => {
    const companyNames = new Map(companies.map((company) => [company.id, company.name]));
    return buildDashboardSnapshot({
      dashboard: 'Company Dashboard',
      companyName: isHoldingContext ? 'Werkudara Group (consolidated)' : (activeCompany?.name || ''),
      consolidated: isHoldingContext,
      year: selectedYear,
      months: isYTDMode
        ? MONTHS_ORDER.slice(0, currentMonthIndex + 1)
        : MONTHS_ORDER.slice(MONTH_MAP[startMonth] ?? 0, (MONTH_MAP[endMonth] ?? 11) + 1),
      periodLabel,
      filters: { department: selectedDept, priority: selectedCategory },
      plans: effectivePlans,
      departments,
      departmentNameAt: nameAt,
      currentDepartmentName: currentName,
      picNames: (plan) => getPicKeysForAggregation(plan, picProfileMap),
      supportPicNames: (plan) => (plan.support_pic_ids || [])
        .map((id) => picProfileMap.get(id)?.full_name)
        .filter(Boolean),
      divisionOf: (plan) => {
        const division = plan.division_id ? divisionById.get(plan.division_id) : null;
        return division ? `${division.department_code} > ${division.code}` : null;
      },
      companyOf: (plan) => companyNames.get(plan.company_id) || null,
      target: annualTarget,
      trend: yoyChartData,
      comparisonYear: hasComparisonData ? comparisonYearValue : null,
      historicalStats: filteredHistoricalStats,
    });
  };

  const orgTitle = orgMetric === 'department_code'
    ? `${activeMetricLabel} by Department`
    : orgMetric === 'division'
      ? `${activeMetricLabel} by Division`
      : `${activeMetricLabel} by PIC`;
  const stratTitle = stratMetric === 'goal_strategy' ? `${activeMetricLabel} by Strategy` : `${activeMetricLabel} by Report Format`;

  if (loading) {
    return (
      <div className="flex-1 bg-gray-50 min-h-screen p-6">
        <div className="animate-pulse space-y-6">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="grid grid-cols-4 gap-4">{[1, 2, 3, 4].map((i) => <div key={i} className="h-24 bg-gray-200 rounded-xl"></div>)}</div>
          <div className="grid grid-cols-2 gap-6"><div className="h-80 bg-gray-200 rounded-xl"></div><div className="h-80 bg-gray-200 rounded-xl"></div></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-gray-50 min-h-screen">
      {/* --- REDESIGNED DASHBOARD HEADER --- */}
      <header className="bg-white/95 backdrop-blur-sm border-b border-gray-200 px-6 py-4 sticky top-0 z-[100]">
        <div className="space-y-4">

          {/* TOP ROW: TITLE & REFRESH BUTTON */}
          <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Company Dashboard</h1>
              <div className="flex items-center gap-3 text-sm text-gray-500 mt-1">
                <span>Executive Performance Overview: FY {selectedYear}</span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">
                  {periodLabel}
                </span>
              </div>
            </div>

            {/* REFRESH & EXPORT BUTTONS */}
            <div className="flex items-center gap-2">
              <DashboardExportButton
                dashboardElementId="admin-dashboard-content"
                title={`Admin Dashboard: ${periodLabel}`}
                dashboardData={{
                  title: `Admin Dashboard: ${periodLabel}`,
                  period: periodLabel,
                  stats: {
                    total: stats.total,
                    achieved: stats.achieved,
                    inProgress: stats.inProgress,
                    pending: stats.pending || 0,
                    notAchieved: stats.notAchieved,
                    completionRate: qualityStats.completionRate,
                    qualityScore: qualityStats.qualityScore,
                  },
                  failureAnalysis,
                  departmentStats: stats.byDepartment,
                  categoryStats,
                  plans: effectivePlans,
                }}
                buildSnapshot={buildExportSnapshot}
              />
              <button
                onClick={handleRefresh}
                disabled={isRefreshing || loading}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 transition-all shadow-sm active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                <RotateCcw size={16} className={isRefreshing ? "animate-spin text-emerald-600" : "text-gray-500"} />
                <span className="font-medium text-sm">{isRefreshing ? 'Refreshing...' : 'Refresh Data'}</span>
              </button>
            </div>
          </div>

          {/* BOTTOM ROW: FILTERS & CONTROLS (The Control Bar) */}
          <div className="flex flex-col xl:flex-row justify-between items-stretch xl:items-center gap-4 bg-gray-50/70 p-3 rounded-xl border border-gray-100">

            {/* LEFT: DATA FILTERS (Grouped) */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Year Selector */}
              <Select
                value={selectedYear.toString()}
                onValueChange={(val) => { setSelectedYear(parseInt(val)); clearDateFilters(); }}
              >
                <SelectTrigger aria-label="Year" className="w-[100px] h-9 text-sm bg-white">
                  <Calendar className="w-3.5 h-3.5 mr-1 text-gray-500" />
                  <SelectValue placeholder="Year" />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_YEARS.map((year) => (
                    <SelectItem key={year} value={year.toString()}>
                      {year}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Department Selector */}
              <Select value={selectedDept} onValueChange={setSelectedDept}>
                <SelectTrigger aria-label="Filter by department" className="w-[145px] h-9 text-sm bg-white">
                  <SelectValue placeholder="All Depts" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Departments</SelectItem>
                  {departments.map((dept) => (
                    <SelectItem key={dept.code} value={dept.code}>
                      {dept.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Category/Priority Selector */}
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger aria-label="Filter by priority" className="w-[130px] h-9 text-sm bg-white">
                  <SelectValue placeholder="All Priorities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All Priorities</SelectItem>
                  <SelectItem value="UH">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                      Ultra High
                    </span>
                  </SelectItem>
                  <SelectItem value="H">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                      High
                    </span>
                  </SelectItem>
                  <SelectItem value="M">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                      Medium
                    </span>
                  </SelectItem>
                  <SelectItem value="L">
                    <span className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-slate-500"></span>
                      Low
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>

              {/* Period Selector */}
              <Select value={selectedPeriod} onValueChange={handlePeriodChange}>
                <SelectTrigger aria-label="Period" className="w-[120px] h-9 text-sm bg-white">
                  <SelectValue placeholder="Period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FY">Full Year</SelectItem>
                  <SelectItem value="Q1">Q1 (Jan-Mar)</SelectItem>
                  <SelectItem value="Q2">Q2 (Apr-Jun)</SelectItem>
                  <SelectItem value="Q3">Q3 (Jul-Sep)</SelectItem>
                  <SelectItem value="Q4">Q4 (Oct-Dec)</SelectItem>
                  <SelectItem value="Custom">Custom...</SelectItem>
                </SelectContent>
              </Select>

              {/* Custom Month Pickers (Only show if Custom) */}
              {selectedPeriod === 'Custom' && (
                <div className="flex items-center gap-1">
                  <Select value={startMonth} onValueChange={setStartMonth}>
                    <SelectTrigger aria-label="Start month" className="w-[70px] h-9 text-sm bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS_ORDER.map(m => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="text-gray-500 text-sm">–</span>
                  <Select value={endMonth} onValueChange={setEndMonth}>
                    <SelectTrigger aria-label="End month" className="w-[70px] h-9 text-sm bg-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS_ORDER.map(m => (
                        <SelectItem key={m} value={m}>{m}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Reset Filters Button (Only show when filters are active) */}
              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="flex items-center gap-1 px-3 py-2 text-xs font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Reset all filters"
                >
                  <X className="w-3.5 h-3.5" />
                  Clear
                </button>
              )}
            </div>

            {/* RIGHT: VIEW MODE TOGGLE */}
            <div className="flex items-center gap-3 border-t xl:border-t-0 xl:border-l border-gray-200 pt-3 xl:pt-0 xl:pl-4">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">View:</span>
              <div className="flex bg-white rounded-lg p-1 shadow-sm border border-gray-200">
                <button
                  onClick={() => setIsCompletionView(false)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${!isCompletionView ? 'bg-purple-100 text-purple-700 shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
                >
                  Score
                </button>
                <button
                  onClick={() => setIsCompletionView(true)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${isCompletionView ? 'bg-emerald-100 text-emerald-700 shadow-sm' : 'text-gray-500 hover:bg-gray-50'}`}
                >
                  Completion
                </button>
              </div>
            </div>
          </div>

          {/* Active Filters Summary */}
          {hasActiveFilters && (
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="text-gray-500">Active:</span>
              {selectedYear !== CURRENT_YEAR && (
                <span className="px-2 py-1 bg-purple-50 text-purple-700 rounded-full">
                  {selectedYear}
                </span>
              )}
              {selectedDept !== 'All' && (
                <span className="px-2 py-1 bg-blue-50 text-blue-800 rounded-full flex items-center gap-1">
                  {getDeptName(selectedDept)} ({selectedDept})
                  <button aria-label="Remove department filter" onClick={clearDeptFilter} className="hover:text-blue-950"><X className="w-3 h-3" aria-hidden="true" /></button>
                </span>
              )}
              {selectedCategory !== 'All' && (
                <span className="px-2 py-1 bg-rose-50 text-rose-700 rounded-full flex items-center gap-1">
                  Priority: {selectedCategory === 'UH' ? 'Ultra High' : selectedCategory === 'H' ? 'High' : selectedCategory === 'M' ? 'Medium' : 'Low'}
                  <button aria-label="Remove priority filter" onClick={clearCategoryFilter} className="hover:text-rose-900"><X className="w-3 h-3" aria-hidden="true" /></button>
                </span>
              )}
              {selectedPeriod !== 'FY' && (
                <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-full flex items-center gap-1">
                  {selectedPeriod === 'Custom' ? getDateRangeLabel() : selectedPeriod}
                  <button aria-label="Remove date filter" onClick={clearDateFilters} className="hover:text-blue-900"><X className="w-3 h-3" aria-hidden="true" /></button>
                </span>
              )}
              <span className="text-gray-500 ml-auto">{filteredPlans.length} plans</span>
            </div>
          )}
        </div>
      </header>

      <main id="admin-dashboard-content" className="p-6">
        {/* Stats Grid - Unified Component */}
        <GlobalStatsGrid
          plans={effectivePlans}
          scope="company"
          loading={loading}
          periodLabel=""
          dateContext={statsDateContext}
          targetPercentage={annualTarget}
          onCardClick={onNavigate ? (cardType) => {
            const statusMap = {
              'all': '',
              'achieved': 'Achieved',
              'in-progress': 'On Progress',
              'open': 'Open',
              'not-achieved': 'Not Achieved',
              'completion': '',
              'verification': ''
            };
            const statusFilter = statusMap[cardType] || '';
            onNavigate('all-plans', { statusFilter });
          } : undefined}
        />

        {/* Weekly Activity Pulse - Real-time department engagement tracking */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* CHART: Department Activity Bar Chart */}
          <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="w-5 h-5 text-blue-600" />
                  <h3 className="text-lg font-bold text-gray-800">Department Activity Pulse</h3>
                </div>
                <p className="text-xs font-medium text-gray-500 mt-1">
                  {formatShortDate(weeklyActivityData.startOfWeek)} - {formatFullDate(weeklyActivityData.endOfWeek)}
                  <span className="ml-2 px-2 py-0.5 bg-blue-50 text-blue-700 text-xs rounded-full font-medium">
                    {weeklyActivityData.totalUpdates} updates
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-3 bg-gray-50 p-1 rounded-lg border border-gray-200">
                {/* VIEW TOGGLE */}
                <div className="flex bg-white rounded shadow-sm">
                  <button
                    onClick={() => setActivityViewMode('dept')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-l ${activityViewMode === 'dept' ? 'bg-emerald-100 text-emerald-700' : 'text-gray-500 hover:bg-gray-50'}`}
                  >
                    By Dept
                  </button>
                  <button
                    onClick={() => setActivityViewMode('daily')}
                    className={`px-3 py-1.5 text-xs font-medium rounded-r border-l ${activityViewMode === 'daily' ? 'bg-emerald-100 text-emerald-700' : 'text-gray-500 hover:bg-gray-50'}`}
                  >
                    Daily Trend
                  </button>
                </div>
                {/* WEEK NAVIGATOR */}
                <div className="flex items-center gap-1">
                  <button onClick={handlePrevWeek} className="p-1 hover:bg-gray-200 rounded" aria-label="Previous week">
                    <ChevronLeft size={16} className="text-gray-600" />
                  </button>
                  <span className="text-xs font-bold w-16 text-center text-gray-700">Week {getWeekNumber(currentDate)}</span>
                  <button onClick={handleNextWeek} className="p-1 hover:bg-gray-200 rounded" aria-label="Next week">
                    <ChevronRight size={16} className="text-gray-600" />
                  </button>
                </div>
              </div>
            </div>

            {/* Color Legend */}
            <div className="flex items-center gap-3 text-xs mb-4">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-600"></span> ≥10</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-blue-500"></span> 5-9</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500"></span> 1-4</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-gray-300"></span> 0</span>
            </div>

            {weeklyActivityData.chartData.length > 0 ? (
              <div className="h-[220px] w-full">
                <ResponsiveContainer>
                  <BarChart data={weeklyActivityData.chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: '#6b7280' }}
                      tickLine={false}
                      axisLine={{ stroke: '#e5e7eb' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#6b7280' }}
                      tickLine={false}
                      axisLine={false}
                      width={30}
                    />
                    <Tooltip
                      cursor={{ fill: 'transparent' }}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const data = payload[0].payload;
                          const label = activityViewMode === 'dept'
                            ? `${getDeptName(data.name)} (${data.name})`
                            : data.name;
                          return (
                            <div className="bg-white p-3 border border-gray-200 shadow-lg rounded-lg">
                              <p className="font-medium text-gray-800">{label}</p>
                              <p className="text-sm text-gray-600 mt-1">
                                <span className="font-bold text-blue-600">{data.value}</span> updates
                              </p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40}>
                      {weeklyActivityData.chartData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.fill} />
                      ))}
                      <LabelList dataKey="value" position="top" fill="#374151" fontSize={11} fontWeight={600} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[220px] flex items-center justify-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
                <div className="text-center">
                  <Activity className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                  <p className="text-gray-500 text-sm font-medium">No activity recorded</p>
                  <p className="text-gray-500 text-xs mt-1">No plan updates for this week</p>
                </div>
              </div>
            )}
          </div>

          {/* LIST: Recent Activity Feed */}
          <div className={`bg-white p-6 rounded-xl border border-gray-200 flex flex-col ${weeklyActivityData.recentUpdates.length > 0 ? 'h-[420px]' : 'h-auto min-h-[200px]'}`}>
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-5 h-5 text-gray-500" />
              <h3 className="text-lg font-bold text-gray-800">Latest Updates</h3>
            </div>

            {/* Timeline Feed - Each log = one distinct event */}
            <div className={`space-y-0 pr-2 custom-scrollbar ${weeklyActivityData.recentUpdates.length > 0 ? 'overflow-y-auto flex-1' : 'flex items-center justify-center'}`}>
              {weeklyActivityData.recentUpdates.length > 0 ? (
                weeklyActivityData.recentUpdates.map((update, index) => (
                  <div key={update.logId} className="relative pl-5 pb-4 last:pb-0">
                    {/* Timeline Line (except last item) */}
                    {index < weeklyActivityData.recentUpdates.length - 1 && (
                      <div className="absolute left-[7px] top-3 bottom-0 w-0.5 bg-gray-100"></div>
                    )}
                    {/* Timeline Dot - Color coded by action type */}
                    <div className={`absolute left-0 top-1.5 h-4 w-4 rounded-full border-2 border-white shadow-sm flex items-center justify-center ${update.changeType?.includes('SUBMIT') ? 'bg-emerald-500' :
                      update.changeType?.includes('STATUS') ? 'bg-blue-500' :
                        update.changeType?.includes('CREATE') ? 'bg-purple-500' :
                          update.changeType?.includes('UPDATE') ? 'bg-amber-500' :
                            'bg-gray-400'
                      }`}>
                      <div className="h-1.5 w-1.5 rounded-full bg-white/80"></div>
                    </div>

                    <div className="flex flex-col gap-0.5">
                      {/* Header: User + Department + Time */}
                      <div className="flex items-center gap-2">
                        {/* FIX: Display ACTOR (who performed the action) not PIC (plan owner) */}
                        <span className="font-semibold text-gray-900 text-sm truncate max-w-[120px]">
                          {update.actor || 'System'}
                        </span>
                        <span className="text-xs px-1.5 py-0.5 bg-blue-50 text-blue-800 rounded font-medium shrink-0">
                          {update.departmentCode}
                        </span>
                        <span className="text-xs text-gray-500 ml-auto shrink-0">
                          {formatRelativeTime(update.timestamp)}
                        </span>
                      </div>

                      {/* Event Description (from audit log) */}
                      <p className="text-xs text-gray-600 leading-snug line-clamp-2" title={update.description}>
                        {getContextualDescription(update)}
                      </p>

                      {/* Event Type Badge */}
                      <div className="flex items-center gap-1 mt-0.5">
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${update.changeType?.includes('SUBMIT') ? 'bg-emerald-50 text-emerald-700' :
                          update.changeType?.includes('STATUS') ? 'bg-blue-50 text-blue-700' :
                            update.changeType?.includes('CREATE') ? 'bg-purple-50 text-purple-700' :
                              update.changeType?.includes('UPDATE') ? 'bg-amber-50 text-amber-700' :
                                'bg-gray-100 text-gray-600'
                          }`}>
                          {update.changeType || 'ACTIVITY'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <Clock className="w-10 h-10 text-gray-300 mb-2 opacity-50" />
                  <p className="text-sm text-gray-500 font-medium">No activity recorded this week</p>
                </div>
              )}
            </div>

            {/* Footer Message */}
            <div className="mt-4 pt-3 border-t border-gray-100 text-center">
              <p className="text-xs text-gray-500">
                Showing the last 20 activities
                {weeklyActivityData.recentUpdates.length > 0 && weeklyActivityData.activeDepts > 0 && (
                  <span className="mx-2">•</span>
                )}
                {weeklyActivityData.recentUpdates.length > 0 && weeklyActivityData.activeDepts > 0 && (
                  <span>
                    {weeklyActivityData.activeDepts} active department{weeklyActivityData.activeDepts !== 1 ? 's' : ''} this week
                  </span>
                )}
              </p>
            </div>
          </div>
        </div>

        {/* Decision Layer: YoY Trend (2/3) + Bottleneck Radar (1/3) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">

          {/* YoY Trend Chart - Left Column (Span 2) */}
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 p-5 h-[340px] flex flex-col">
            {/* Chart Header */}
            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start mb-3 gap-3">
              {/* LEFT: Standardized Title & Subtitle */}
              <div>
                <h3 className="text-lg font-bold text-gray-800">Performance Trend (YoY)</h3>
                <p className="text-xs font-medium text-gray-500 mt-1">
                  {dateContextLabel}
                </p>
              </div>

              {/* RIGHT: Compact Controls & Legend */}
              <div className="flex items-center gap-3 bg-gray-50/50 px-2.5 py-1.5 rounded-lg border border-gray-100">
                {/* Compact Compare Input */}
                <div className="flex items-center gap-1.5">
                  <label className="text-xs font-medium text-gray-500 whitespace-nowrap">Compare:</label>
                  <select
                    value={comparisonYear}
                    onChange={(e) => setComparisonYear(e.target.value)}
                    aria-label="Compare with year"
                    className="h-7 w-20 px-2 text-sm text-gray-700 bg-white border border-gray-200 rounded focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all cursor-pointer"
                  >
                    <option value="none">None</option>
                    <option value="prev_year">{selectedYear - 1}</option>
                    {COMPARISON_YEARS.filter(y => y !== selectedYear && y !== selectedYear - 1).map((year) => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>
                {/* Divider */}
                <div className="h-4 w-px bg-gray-300 hidden sm:block"></div>
                {/* Compact Legend */}
                <div className="flex items-center gap-3 text-xs font-medium">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-700"></span>
                    <span className="text-gray-600">{selectedYear}</span>
                  </div>
                  {comparisonYear !== 'none' && hasComparisonData && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                      <span className="text-gray-600">{comparisonLabel}</span>
                    </div>
                  )}
                  {annualTarget && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500"></span>
                      <span className="text-gray-600">Target</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* No comparison data warning */}
            {comparisonYear !== 'none' && !hasComparisonData && (
              <div className="mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700">
                No data available for {comparisonLabel}
              </div>
            )}

            {/* Verification Score not available for historical years warning */}
            {!isCompletionView && selectedYear < 2026 && (
              <div className="mb-3 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
                Verification Score system was introduced in 2026. No score data available for {selectedYear}.
              </div>
            )}

            <div className="flex-1 min-h-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={yoyChartData} margin={{ top: 5, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#6b7280' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#6b7280' }} tickFormatter={(v) => `${v}%`} width={40} />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (active && payload && payload.length) {
                        // Extract values for gap calculations
                        const currentVal = payload[0]?.value ?? null;
                        const prevVal = payload[1]?.value ?? null;
                        const targetRate = annualTarget || 80; // Use dynamic target or default to 80%

                        // Calculate gaps with precision formatting
                        const canShowYoYGap = currentVal !== null && prevVal !== null && payload.length > 1;
                        const yoyGap = canShowYoYGap ? Number((currentVal - prevVal).toFixed(1)) : 0;
                        const targetGap = currentVal !== null ? Number((currentVal - targetRate).toFixed(1)) : null;

                        // Helper for trend styling
                        const getTrend = (val) => ({
                          color: val >= 0 ? 'text-emerald-600' : 'text-red-600',
                          icon: val >= 0 ? '▲' : '▼',
                          prefix: val >= 0 ? '+' : ''
                        });

                        const yoyTrend = getTrend(yoyGap);
                        const targetTrend = targetGap !== null ? getTrend(targetGap) : null;

                        return (
                          <div className="bg-white p-3 border border-gray-200 shadow-xl rounded-lg min-w-[180px]">
                            <p className="font-bold text-gray-700 mb-2 border-b pb-1">{`Month: ${label}`}</p>
                            {/* Individual year values */}
                            {payload.map((entry, index) => (
                              entry.value !== null && (
                                <div key={index} className="flex justify-between items-center text-sm mb-1">
                                  <span style={{ color: entry.color }} className="font-medium mr-3">{entry.name}:</span>
                                  <span className="font-bold">{entry.value}%</span>
                                </div>
                              )
                            ))}
                            {/* Target reference line */}
                            <div className="flex justify-between items-center text-sm mb-1 opacity-60">
                              <span className="font-medium mr-3 text-red-500">Target:</span>
                              <span className="font-bold text-red-500">{targetRate}%</span>
                            </div>
                            {/* Gap metrics */}
                            <div className="mt-2 pt-2 border-t border-gray-100 space-y-1">
                              {canShowYoYGap && (
                                <div className={`flex justify-between items-center text-sm font-bold ${yoyTrend.color}`}>
                                  <span className="text-xs uppercase text-gray-500">YoY Gap:</span>
                                  <span>{yoyTrend.prefix}{yoyGap.toFixed(1)}% {yoyTrend.icon}</span>
                                </div>
                              )}
                              {targetTrend && (
                                <div className={`flex justify-between items-center text-sm font-bold ${targetTrend.color}`}>
                                  <span className="text-xs uppercase text-gray-500">vs Target:</span>
                                  <span>{targetTrend.prefix}{targetGap.toFixed(1)}% {targetTrend.icon}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  {/* Reference Area to highlight selected date range */}
                  {highlightRange && (
                    <ReferenceArea
                      x1={highlightRange.x1}
                      x2={highlightRange.x2}
                      fill="#dcfce7"
                      fillOpacity={0.5}
                      stroke="#86efac"
                      strokeOpacity={0.8}
                    />
                  )}
                  {/* Target Reference Line */}
                  {annualTarget && (
                    <ReferenceLine
                      y={annualTarget}
                      stroke="#ef4444"
                      strokeWidth={2}
                      strokeDasharray="8 4"
                      label={{ value: `Target ${annualTarget}%`, position: 'right', fill: '#ef4444', fontSize: 11 }}
                    />
                  )}
                  <Line
                    type="monotone"
                    dataKey={isCompletionView ? 'main_completion' : 'main_score'}
                    stroke="#02378D"
                    strokeWidth={2.5}
                    dot={{ fill: '#02378D', r: 4 }}
                    connectNulls
                    name={`${selectedYear}`}
                  />
                  {comparisonYear !== 'none' && hasComparisonData && (
                    <Line
                      type="monotone"
                      dataKey={isCompletionView ? 'compare_completion' : 'compare_score'}
                      stroke="#f59e0b"
                      strokeWidth={2}
                      strokeDasharray="5 5"
                      dot={{ fill: '#f59e0b', r: 3 }}
                      connectNulls
                      name={comparisonLabel}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Bottleneck Radar - Right Column */}
          <BottleneckChart
            plans={!isHistoricalView ? filteredPlans : []}
            getDeptName={getDeptName}
            failureReasons={failureAnalysis.reasons}
            selectedPeriod={selectedPeriod}
            selectedMonths={MONTHS_ORDER.slice(MONTH_MAP[startMonth], MONTH_MAP[endMonth] + 1)}
            departments={departments}
            dateContextLabel={dateContextLabel}
            onReasonClick={(reason) => {
              const params = new URLSearchParams();
              params.set('status', 'Not Achieved');
              params.set('reason', reason);
              if (selectedDept && selectedDept !== 'All') params.set('dept', selectedDept);
              if (startMonth !== 'Jan') params.set('startMonth', startMonth);
              if (endMonth !== 'Dec') params.set('endMonth', endMonth);
              navigate(`/plans?${params.toString()}`);
            }}
          />
        </div>

        {/* Strategic Performance - Focus Area & Priority Execution */}
        {!isHistoricalView && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Focus Area Performance - Horizontal Bar Chart */}
            <div className="bg-white p-6 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-slate-600" />
                  <h3 className="text-lg font-bold text-gray-800">Success Rate by Focus Area</h3>
                </div>
                <SortDropdown value={focusAreaSort} onChange={setFocusAreaSort} />
              </div>
              <p className="text-xs font-medium text-gray-500 mb-4">{dateContextLabel}</p>
              {sortedFocusAreaStats.length > 0 ? (
                <div className="h-[280px] w-full">
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={sortedFocusAreaStats}
                      margin={{ left: 10, right: 50, top: 5, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f0f0f0" />
                      <XAxis type="number" domain={[0, 100]} hide />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={150}
                        tick={{ fontSize: 11, fill: '#4b5563' }}
                        tickLine={false}
                        axisLine={false}
                        interval={0}
                      />
                      <Tooltip
                        cursor={{ fill: 'transparent' }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-white p-3 border border-gray-200 shadow-lg rounded-lg min-w-[180px]">
                                <p className="font-medium text-gray-800 text-sm mb-2">{data.fullName}</p>
                                <div className="space-y-1">
                                  <p className="flex justify-between">
                                    <span className="text-gray-500">{isCompletionView ? 'Completion:' : 'Avg Score:'}</span>
                                    <span className={`font-bold ${data.rate >= 80 ? 'text-emerald-600' : data.rate >= 50 ? 'text-amber-600' : 'text-red-600'}`}>
                                      {data.rate}%
                                    </span>
                                  </p>
                                  <p className="flex justify-between">
                                    <span className="text-gray-500">Volume:</span>
                                    <span className="font-medium">{data.volume} plans</span>
                                  </p>
                                  {isCompletionView && (
                                    <p className="flex justify-between text-xs">
                                      <span className="text-gray-500">Achieved:</span>
                                      <span className="text-gray-600">{data.achieved} of {data.volume}</span>
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar
                        dataKey="rate"
                        radius={[0, 4, 4, 0]}
                        barSize={24}
                      >
                        {sortedFocusAreaStats.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={entry.rate >= 80 ? '#059669' : entry.rate >= 50 ? '#f59e0b' : '#ef4444'}
                          />
                        ))}
                        <LabelList
                          dataKey="rate"
                          position="right"
                          formatter={(val) => `${val}%`}
                          fill="#374151"
                          fontSize={11}
                          fontWeight={600}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[280px] flex flex-col items-center justify-center bg-gray-50 rounded-lg">
                  <AlertTriangle className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-gray-500 text-sm font-medium">No focus area data available</p>
                  {selectedDept !== 'All' && (
                    <p className="text-gray-500 text-xs mt-1">
                      Department "{selectedDept}" has no plans in this period
                    </p>
                  )}
                  {filteredPlans.length === 0 && selectedDept === 'All' && (
                    <p className="text-gray-500 text-xs mt-1">
                      Try adjusting your date range or filters
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Priority Execution - Horizontal Bar Chart */}
            <div className="bg-white p-6 rounded-xl border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-slate-600" />
                  <h3 className="text-lg font-bold text-gray-800">Execution by Priority</h3>
                </div>
                <SortDropdown value={categorySort} onChange={setCategorySort} />
              </div>
              <p className="text-xs font-medium text-gray-500 mb-4">{dateContextLabel}</p>
              {sortedCategoryStats.length > 0 ? (
                <div className="h-[280px] w-full">
                  <ResponsiveContainer>
                    <BarChart
                      layout="vertical"
                      data={sortedCategoryStats}
                      margin={{ left: 10, right: 50, top: 5, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} vertical={true} stroke="#f0f0f0" />
                      <XAxis type="number" domain={[0, 100]} hide />
                      <YAxis
                        dataKey="name"
                        type="category"
                        width={100}
                        tick={{ fontSize: 12, fill: '#374151', fontWeight: 600 }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'transparent' }}
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const data = payload[0].payload;
                            return (
                              <div className="bg-white p-3 border border-gray-200 shadow-lg rounded-lg min-w-[180px]">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: data.color }}></span>
                                  <p className="font-medium text-gray-800">{data.name} ({data.shortName})</p>
                                </div>
                                <div className="space-y-1">
                                  <p className="flex justify-between">
                                    <span className="text-gray-500">{isCompletionView ? 'Completion:' : 'Avg Score:'}</span>
                                    <span className="font-bold" style={{ color: data.color }}>{data.rate}%</span>
                                  </p>
                                  <p className="flex justify-between">
                                    <span className="text-gray-500">Volume:</span>
                                    <span className="font-medium">{data.volume} plans</span>
                                  </p>
                                  {isCompletionView && (
                                    <p className="flex justify-between text-xs">
                                      <span className="text-gray-500">Achieved:</span>
                                      <span className="text-gray-600">{data.achieved} of {data.volume}</span>
                                    </p>
                                  )}
                                </div>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Bar
                        dataKey="rate"
                        radius={[0, 4, 4, 0]}
                        barSize={32}
                      >
                        {sortedCategoryStats.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                        <LabelList
                          dataKey="rate"
                          position="right"
                          formatter={(val) => `${val}%`}
                          fill="#374151"
                          fontSize={12}
                          fontWeight={600}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-[280px] flex flex-col items-center justify-center bg-gray-50 rounded-lg">
                  <AlertTriangle className="w-8 h-8 text-gray-300 mb-2" />
                  <p className="text-gray-500 text-sm font-medium">No priority data available</p>
                  {selectedDept !== 'All' && (
                    <p className="text-gray-500 text-xs mt-1">
                      Department "{selectedDept}" has no plans in this period
                    </p>
                  )}
                  {filteredPlans.length === 0 && selectedDept === 'All' && (
                    <p className="text-gray-500 text-xs mt-1">
                      Try adjusting your date range or filters
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Strategy Analysis - Combo Chart (Volume + Completion) */}
        {!isHistoricalView && filteredPlans.length > 0 && (
          <div className="mb-6">
            <StrategyComboChart
              plans={filteredPlans}
              isCompletionView={isCompletionView}
              sortMode={stratChartSort}
              onSortChange={setStratChartSort}
              dateContextLabel={dateContextLabel}
            />
          </div>
        )}

        {/* Performance by Department/PIC */}
        <div className="bg-white rounded-xl border border-gray-100 p-6 mb-6">
          <div className="flex items-start justify-between mb-2">
            <div>
              <h3 className="text-lg font-bold text-gray-800">{orgTitle}</h3>
              <p className="text-xs font-medium text-gray-500 mt-1">
                {dateContextLabel} · {sortedOrgChartData.length} items
                {isHistoricalView && orgMetric === 'department_code' && (
                  <span className="ml-2 text-amber-600 italic">(Historical avg.)</span>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <SortDropdown value={orgChartSort} onChange={setOrgChartSort} />
              <ChartDropdown
                value={orgMetric}
                onChange={setOrgMetric}
                options={[
                  { value: 'department_code', label: 'Department' },
                  ...(canBreakDownByDivision ? [{ value: 'division', label: 'Division' }] : []),
                  { value: 'pic', label: 'PIC' },
                ]}
              />
            </div>
          </div>
          {isHistoricalView && orgMetric !== 'department_code' ? (
            <div className="h-[300px] flex items-center justify-center bg-gray-50 rounded-lg border border-dashed border-gray-200">
              <div className="text-center px-6">
                <Users className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500 text-sm font-medium">
                  {orgMetric === 'division' ? 'Division' : 'PIC'} breakdown not available
                </p>
                <p className="text-gray-500 text-xs mt-1">Historical data is stored at department level only</p>
              </div>
            </div>
          ) : (
            <PerformanceChart data={sortedOrgChartData} xKey="name" yKey="rate" height={300} hideHeader />
          )}
        </div>

        {/* Department Leaderboard */}
        <div className="bg-white rounded-xl border border-gray-100">
          <div className="p-5 border-b border-gray-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-yellow-500" />Department Leaderboard
              </h2>
              <p className="text-xs font-medium text-gray-500 mt-1">{dateContextLabel} · Ranked by {isCompletionView ? 'completion rate' : 'verification score'}</p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              {isCompletionView ? (
                <>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-600"></span> ≥90%</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-400"></span> 70-89%</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-emerald-300"></span> &lt;70%</span>
                </>
              ) : (
                <>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-600"></span> ≥90%</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-500"></span> 70-89%</span>
                  <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-amber-400"></span> &lt;70%</span>
                </>
              )}
            </div>
          </div>
          <div className="divide-y divide-gray-100">
            {filteredLeaderboard.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                {selectedDept !== 'All'
                  ? `No data for ${getDeptName(selectedDept)} in ${selectedYear}`
                  : `No data for ${selectedYear}`}
              </div>
            ) : (
              filteredLeaderboard.map((dept, index) => {
                // Dynamic color based on isCompletionView
                const progressColor = isCompletionView
                  ? (dept.rate >= 90 ? '#059669' : dept.rate >= 70 ? '#34d399' : '#6ee7b7') // Emerald shades
                  : (dept.rate >= 90 ? '#d97706' : dept.rate >= 70 ? '#f59e0b' : '#fbbf24'); // Amber shades
                const textColor = isCompletionView
                  ? (dept.rate >= 90 ? '#059669' : dept.rate >= 70 ? '#10b981' : '#34d399')
                  : (dept.rate >= 90 ? '#d97706' : dept.rate >= 70 ? '#f59e0b' : '#fbbf24');

                return (
                  <div key={dept.code} className={`p-4 flex items-center gap-4 ${index < 3 && selectedDept === 'All' ? 'bg-gradient-to-r from-yellow-50/50 to-transparent' : ''}`}>
                    <div className="w-8 flex justify-center">{getRankIcon(index)}</div>
                    <div className="w-14 text-center"><span className="font-mono text-sm font-semibold bg-blue-100 text-blue-800 px-2 py-1 rounded">{dept.code}</span></div>
                    <div className="flex-1">
                      <p className="font-medium text-gray-800">
                        {getDeptName(dept.code)}
                        {/* Units retired mid-year are ranked on the months they actually worked. */}
                        {dept.activePeriod && dept.activePeriod !== 'Jan–Dec' && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-gray-100 text-gray-600 text-xs font-medium align-middle">
                            {dept.activePeriod}
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-gray-500">
                        {dept.isHistorical
                          ? <span className="text-amber-600 italic">Historical data</span>
                          : isCompletionView
                            ? `${dept.achieved} of ${dept.total} achieved`
                            : `${dept.graded} graded of ${dept.total} total`
                        }
                      </p>
                    </div>
                    <div className="w-40">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-3 bg-gray-100 rounded-full overflow-hidden relative">
                          {/* Target marker */}
                          {annualTarget && isCompletionView && (
                            <div
                              className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-10"
                              style={{ left: `${annualTarget}%` }}
                            />
                          )}
                          <div className="h-full rounded-full" style={{ width: `${Math.min(dept.rate, 100)}%`, backgroundColor: progressColor }} />
                        </div>
                        <span className="text-sm font-bold w-12 text-right" style={{ color: textColor }}>{dept.rate}%</span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
    </div>
  );
}


