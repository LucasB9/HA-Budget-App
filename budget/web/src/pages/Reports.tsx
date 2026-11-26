import { Link } from 'react-router-dom';
import { carryTotals, formatMonthFr } from '@budget/shared';
import { BudgetTabs } from '../components/BudgetTabs';
import { EmptyState, ErrorBox, Loading, Money, MonthSwitcher } from '../components/ui';
import { ApiError } from '../lib/api';
import { useMonthParam } from '../lib/format';
import { useDashboard } from '../lib/queries';

/** Where each envelope stands on what it carries into the month: ahead (positive) or behind (negative). */
export function Reports(): JSX.Element {
  const [month, setMonth] = useMonthParam();
  const dash = useDashboard(month);

  const rows = (dash.data?.groups ?? [])
    .flatMap((g) => g.categories.filter((c) => c.carryIn !== 0).map((c) => ({ id: c.categoryId, name: c.name, group: g.name, carry: c.carryIn })))
    .sort((a, b) => b.carry - a.carry);
  const totals = carryTotals(rows.map((r) => r.carry));
  const missing = dash.error instanceof ApiError && dash.error.code === 'month_not_found';

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">Budget</h1>
        <MonthSwitcher month={month} onChange={setMonth} />
      </div>
      <BudgetTabs month={month} />

      {dash.isLoading ? <Loading /> : null}
      {dash.error && !missing ? <ErrorBox error={dash.error} /> : null}
      {missing ? (
        <EmptyState>
          Ce mois n'est pas encore créé. <Link to={`/?m=${month}`}>Le créer depuis la vue mensuelle</Link>
        </EmptyState>
      ) : null}

      {dash.data ? (
        <>
          <p className="muted small">
            Reports sur <span style={{ textTransform: 'capitalize' }}>{formatMonthFr(month)}</span> : positif, l'enveloppe a de l'avance ;
            négatif, elle est en retard.
          </p>

          {rows.length === 0 ? (
            <EmptyState>Aucun report sur ce mois.</EmptyState>
          ) : (
            <div className="card card-flush list">
              {rows.map((r) => (
                <div key={r.id} className="row row-static">
                  <div className="row-main">
                    <div className="row-title">{r.name}</div>
                    <div className="row-sub">{r.group}</div>
                  </div>
                  <Money cents={r.carry} signed className={r.carry > 0 ? 'good' : 'bad'} />
                </div>
              ))}
            </div>
          )}

          <div className="card stack">
            <div className="spread">
              <span className="muted">Total des avances</span>
              <Money cents={totals.advances} signed className="good" />
            </div>
            <div className="spread">
              <span className="muted">Total des dépassements</span>
              <Money cents={totals.overruns} className={totals.overruns < 0 ? 'bad' : ''} />
            </div>
            <div className="spread" style={{ fontWeight: 600 }}>
              <span>Net</span>
              <Money cents={totals.net} signed className={totals.net < 0 ? 'bad' : totals.net > 0 ? 'good' : ''} />
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
