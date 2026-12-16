import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

// Same lock rules the plan table reads (system_settings + monthly_lock_schedules),
// for screens that need to know whether a plan is still editable.
const DEFAULTS = { isLockEnabled: false, lockCutoffDay: 6, monthlyOverrides: [] };

export function useLockSettings(companyId) {
  const [settings, setSettings] = useState(DEFAULTS);

  useEffect(() => {
    if (!supabase || !companyId || companyId === '__pending__') return undefined;
    let cancelled = false;

    (async () => {
      const [{ data: settingsData, error }, { data: schedules }] = await Promise.all([
        supabase.from('system_settings').select('is_lock_enabled, lock_cutoff_day').eq('company_id', companyId).maybeSingle(),
        supabase.from('monthly_lock_schedules').select('month_index, year, lock_date, is_force_open').eq('company_id', companyId),
      ]);
      if (cancelled || error) return;
      setSettings({
        isLockEnabled: settingsData?.is_lock_enabled ?? false,
        lockCutoffDay: settingsData?.lock_cutoff_day ?? 6,
        monthlyOverrides: schedules || [],
      });
    })().catch((err) => console.error('Error fetching lock settings:', err));

    return () => { cancelled = true; };
  }, [companyId]);

  return settings;
}
