import { useLocation, useNavigate } from 'react-router-dom';
import { Segmented } from './ui';

/** Switches between the monthly view and the carry recap, keeping the selected month. */
export function BudgetTabs({ month }: { month: string }): JSX.Element {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <Segmented
      label="Vue"
      value={pathname === '/reports' ? 'reports' : 'month'}
      onChange={(view) => navigate(view === 'reports' ? `/reports?m=${month}` : `/?m=${month}`)}
      options={[
        { value: 'month', label: 'Mois' },
        { value: 'reports', label: 'Récap' },
      ]}
    />
  );
}
