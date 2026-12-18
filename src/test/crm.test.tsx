import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../crm/App';
import { CRM_STORAGE_KEY, CrmProvider, useCrm } from '../crm/store/CrmContext';
import { SkeuoThemeProvider } from '../kit';

function renderApp() {
  return render(<App />);
}

function getSidebarNav() {
  return screen.getByRole('complementary', { name: 'Primary navigation' });
}

function getNavButton(label: string) {
  return within(getSidebarNav()).getByRole('button', {
    name: new RegExp(`^${label}(?:\\s+(?:\\d+|99\\+))?$`, 'i'),
  });
}

describe('Folio CRM App navigation & views', () => {
  it('renders <App /> and navigates all 10 CRM views plus Kit Studio cleanly', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Elena/i);
    expect(screen.getByText('Revenue vs Target')).toBeInTheDocument();

    const views: Array<{ nav: string; expectedHeading: RegExp }> = [
      { nav: 'Pipeline', expectedHeading: /Sales Pipeline/i },
      { nav: 'Inbox', expectedHeading: /Correspondence Inbox/i },
      { nav: 'Contacts', expectedHeading: /Address Book/i },
      { nav: 'Companies', expectedHeading: /Account Dossiers/i },
      { nav: 'Tasks', expectedHeading: /Legal-Pad Tasks/i },
      { nav: 'Calendar', expectedHeading: /Desk Blotter Calendar/i },
      { nav: 'Quotes', expectedHeading: /Letterhead Quotations/i },
      { nav: 'Reports', expectedHeading: /Revenue & Win\/Loss Reports/i },
      { nav: 'Kit Studio', expectedHeading: /Folio Kit Studio/i },
      { nav: 'Settings', expectedHeading: /Desk & Preferences/i },
      { nav: 'Dashboard', expectedHeading: /Elena/i },
    ];

    for (const item of views) {
      const navBtn = getNavButton(item.nav);
      await user.click(navBtn);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        item.expectedHeading,
      );
    }
  });
});

describe('Deals, rotting indicator, lostReason & stage probability invariants', () => {
  it('creates a new deal via modal and updates Pipeline & Dashboard dynamically', async () => {
    const user = userEvent.setup();
    renderApp();

    // Seed has 8 open deals (dl-1,2,3,5,6,8,9,10)
    expect(screen.getByText(/8 open deals in motion/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /New deal/i }));
    const dialog = screen.getByRole('dialog', { name: 'New Deal' });
    const nameInput = within(dialog).getByPlaceholderText(
      /Alder & Finch Regional Rollout/i,
    );
    await user.type(nameInput, 'Apex Robotics Telemetry');
    await user.click(within(dialog).getByRole('button', { name: 'Create Deal' }));

    expect(screen.getByText(/9 open deals in motion/i)).toBeInTheDocument();

    await user.click(getNavButton('Pipeline'));
    expect(screen.getByText('Apex Robotics Telemetry')).toBeInTheDocument();
  });

  it('moves deals to won and lost with lostReason capture and shows rotting indicator', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(getNavButton('Pipeline'));

    // Kestrel Assay Tracking Pilot (created -22d ago) triggers rotting badge (> 14d)
    expect(
      screen.getByRole('button', { name: /^Kestrel Assay Tracking Pilot,.*rotting$/i }),
    ).toBeInTheDocument();

    // Move Alder & Finch Global Routing Suite to Closed won via card menu
    await user.click(
      screen.getByRole('button', {
        name: 'Deal actions for Alder & Finch Global Routing Suite',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Move to Closed won' }));
    expect(screen.getByText('Deal marked Closed won')).toBeInTheDocument();

    // Move Kestrel Assay Tracking Pilot to Closed lost via LostReason modal
    await user.click(
      screen.getByRole('button', {
        name: 'Deal actions for Kestrel Assay Tracking Pilot',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Move to Closed lost' }));

    const lostDialog = screen.getByRole('dialog', { name: 'Mark Deal Closed Lost' });
    await user.click(
      within(lostDialog).getByRole('button', { name: 'Missing ERP connector' }),
    );
    await user.click(
      within(lostDialog).getByRole('button', { name: 'Confirm Closed Lost' }),
    );

    // Enable Show lost toggle to confirm lost deal & open drawer to verify lostReason
    await user.click(screen.getByRole('switch', { name: 'Show lost' }));
    await user.click(
      screen.getByRole('button', { name: /^Kestrel Assay Tracking Pilot,/i }),
    );
    const drawer = screen.getByRole('dialog', {
      name: 'Kestrel Assay Tracking Pilot',
    });
    expect(within(drawer).getByText('Missing ERP connector')).toBeInTheDocument();
  });

  it('enforces locked 100% won and 0% lost probabilities in Settings > Pipeline', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(getNavButton('Settings'));
    const settingsTabs = screen.getByRole('navigation', { name: 'Settings sections' });
    await user.click(within(settingsTabs).getByRole('button', { name: 'Pipeline' }));

    const wonInput = screen.getByLabelText('Closed won probability input');
    const lostInput = screen.getByLabelText('Closed lost probability input');
    const qualifiedInput = screen.getByLabelText('Qualified probability input');

    expect(wonInput).toBeDisabled();
    expect(wonInput).toHaveValue(100);
    expect(lostInput).toBeDisabled();
    expect(lostInput).toHaveValue(0);

    expect(qualifiedInput).not.toBeDisabled();
    fireEvent.change(qualifiedInput, { target: { value: '42' } });
    expect(qualifiedInput).toHaveValue(42);
  });
});

describe('Tasks, Quotes, Kit Studio widget toggle & Persistence', () => {
  it('supports Legal Pad quick-add and strikethrough task toggling', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(getNavButton('Tasks'));

    const quickInput = screen.getByLabelText('Quick add task');
    await user.type(quickInput, 'Call Marcus on contract terms');
    await user.click(screen.getByRole('button', { name: 'Add' }));

    const pad = screen.getByRole('region', { name: /FOLIO · LEGAL PAD/i });
    const taskText = within(pad).getByText('Call Marcus on contract terms');
    const taskRow = taskText.closest('.ts-row');
    expect(taskRow).not.toBeNull();
    expect(taskRow).not.toHaveClass('is-done');

    const toggleBox = within(pad).getByRole('checkbox', {
      name: 'Mark "Call Marcus on contract terms" done',
    });
    await user.click(toggleBox);

    // Switch to All so we can still verify .is-done strikethrough row
    await user.click(screen.getByRole('radio', { name: /All/i }));
    const doneRow = within(pad)
      .getByText('Call Marcus on contract terms')
      .closest('.ts-row');
    expect(doneRow).toHaveClass('is-done');
  });

  it('transitions Quote Draft -> Sent -> Accepted stamps and syncs linked deal to won', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(getNavButton('Quotes'));

    // Select QT-2025-102 (Northstar Foundry, Draft, linked to dl-2)
    await user.click(screen.getByRole('button', { name: /QT-2025-102/i }));
    expect(
      screen.getByRole('status', { name: /DRAFT QT-2025-102/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(
      screen.getByRole('status', { name: /DISPATCHED/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Accepted' }));
    expect(
      screen.getByRole('status', { name: /ACCEPTED/i }),
    ).toBeInTheDocument();

    // Open linked deal to verify it synced to Closed won
    await user.click(screen.getByRole('button', { name: 'Open deal' }));
    const dealDrawer = screen.getByRole('dialog', {
      name: 'Northstar Foundry Telemetry Expansion',
    });
    expect(within(dealDrawer).getAllByText('Closed won').length).toBeGreaterThan(0);
  });

  it('toggles Dashboard widgets in Kit Studio and supports resetDemo + localStorage persistence', async () => {
    const user = userEvent.setup();
    const { unmount } = renderApp();

    expect(
      screen.getByRole('region', { name: 'Desk sticky notes' }),
    ).toBeInTheDocument();

    await user.click(getNavButton('Kit Studio'));

    const notesCheckbox = screen.getByRole('checkbox', {
      name: 'Desk Sticky Notes',
    });
    expect(notesCheckbox).toHaveAttribute('aria-checked', 'true');
    await user.click(notesCheckbox);
    expect(notesCheckbox).toHaveAttribute('aria-checked', 'false');

    await user.click(getNavButton('Dashboard'));
    expect(
      screen.queryByRole('region', { name: 'Desk sticky notes' }),
    ).not.toBeInTheDocument();

    // Verify localStorage persisted hiddenWidgets across remount
    await waitFor(() => {
      const saved = localStorage.getItem(CRM_STORAGE_KEY);
      expect(saved).toContain('"notes"');
    });
    unmount();

    renderApp();
    expect(
      screen.queryByRole('region', { name: 'Desk sticky notes' }),
    ).not.toBeInTheDocument();

    // Restore via Kit Studio "Restore all widgets"
    await user.click(getNavButton('Kit Studio'));
    await user.click(screen.getByRole('button', { name: /Restore all widgets/i }));
    await user.click(getNavButton('Dashboard'));
    expect(
      screen.getByRole('region', { name: 'Desk sticky notes' }),
    ).toBeInTheDocument();

    // Verify resetDemo in Settings > Data restores seed data cleanly
    await user.click(getNavButton('Settings'));
    await user.click(screen.getByRole('button', { name: 'Data' }));
    await user.click(screen.getByRole('button', { name: /Restore demo data/i }));
    expect(screen.getByText('Demo workspace restored')).toBeInTheDocument();
  });
});

describe('Orphan-safe deletions & store invariants', () => {
  it('safely unlinks dependent records on removeDeal, removeContacts, and removeCompany', async () => {
    const user = userEvent.setup();

    function StoreProbe() {
      const {
        deals,
        contacts,
        companies,
        tasks,
        events,
        threads,
        quotes,
        stages,
        activeDealId,
        activeContactId,
        activeCompanyKey,
        openDeal,
        openContact,
        openCompany,
        removeDeal,
        removeContacts,
        removeCompany,
        updateStageProb,
        isDealRotting,
      } = useCrm();

      const dl1 = deals.find((d) => d.id === 'dl-1');
      const dl5 = deals.find((d) => d.id === 'dl-5');
      const wonStage = stages.find((s) => s.id === 'won');
      const lostStage = stages.find((s) => s.id === 'lost');

      return (
        <div>
          <div data-testid="counts">
            {`${deals.length}|${contacts.length}|${companies.length}|${quotes.length}`}
          </div>
          <div data-testid="drawers">
            {`${activeDealId ?? 'none'}|${activeContactId ?? 'none'}|${activeCompanyKey ?? 'none'}`}
          </div>
          <div data-testid="rotting">
            {`${dl1 ? isDealRotting(dl1) : 'missing'}|${dl5 ? isDealRotting(dl5) : 'missing'}`}
          </div>
          <div data-testid="locked-probs">
            {`${wonStage?.prob}|${lostStage?.prob}`}
          </div>
          <div data-testid="orphans">
            {`tasksWithDl1=${tasks.filter((t) => t.deal === 'dl-1').length}|eventsWithDl1=${events.filter((e) => e.deal === 'dl-1').length}|threadsWithDl1=${threads.filter((th) => th.deal === 'dl-1').length}|dealsWithCt2=${deals.filter((d) => d.contact === 'ct-2').length}|threadsWithCt2=${threads.filter((th) => th.contact === 'ct-2').length}`}
          </div>
          <button type="button" onClick={() => openDeal('dl-1')}>
            Open dl-1
          </button>
          <button type="button" onClick={() => removeDeal('dl-1')}>
            Remove dl-1
          </button>
          <button type="button" onClick={() => openContact('ct-2')}>
            Open ct-2
          </button>
          <button type="button" onClick={() => removeContacts(['ct-2'])}>
            Remove ct-2
          </button>
          <button type="button" onClick={() => openCompany('co-1')}>
            Open co-1
          </button>
          <button type="button" onClick={() => removeCompany('co-1')}>
            Remove co-1
          </button>
          <button
            type="button"
            onClick={() => {
              updateStageProb('won', 40);
              updateStageProb('lost', 80);
            }}
          >
            Mutate Locked
          </button>
        </div>
      );
    }

    render(
      <SkeuoThemeProvider>
        <CrmProvider>
          <StoreProbe />
        </CrmProvider>
      </SkeuoThemeProvider>,
    );

    expect(screen.getByTestId('rotting')).toHaveTextContent('false|true');
    await user.click(screen.getByRole('button', { name: 'Mutate Locked' }));
    expect(screen.getByTestId('locked-probs')).toHaveTextContent('100|0');

    // removeDeal unlinks tasks/events/threads, removes linked quotes, closes DealDrawer
    await user.click(screen.getByRole('button', { name: 'Open dl-1' }));
    expect(screen.getByTestId('drawers')).toHaveTextContent('dl-1|none|none');
    await user.click(screen.getByRole('button', { name: 'Remove dl-1' }));
    expect(screen.getByTestId('drawers')).toHaveTextContent('none|none|none');
    expect(screen.getByTestId('orphans')).toHaveTextContent(
      'tasksWithDl1=0|eventsWithDl1=0|threadsWithDl1=0',
    );

    // removeContacts unlinks deals/tasks/quotes, removes threads for deleted contact, closes ContactDrawer
    await user.click(screen.getByRole('button', { name: 'Open ct-2' }));
    expect(screen.getByTestId('drawers')).toHaveTextContent('none|ct-2|none');
    await user.click(screen.getByRole('button', { name: 'Remove ct-2' }));
    expect(screen.getByTestId('drawers')).toHaveTextContent('none|none|none');
    expect(screen.getByTestId('orphans')).toHaveTextContent(
      'dealsWithCt2=0|threadsWithCt2=0',
    );

    // removeCompany closes CompanyDrawer cleanly
    await user.click(screen.getByRole('button', { name: 'Open co-1' }));
    expect(screen.getByTestId('drawers')).toHaveTextContent('none|none|co-1');
    await user.click(screen.getByRole('button', { name: 'Remove co-1' }));
    expect(screen.getByTestId('drawers')).toHaveTextContent('none|none|none');
  });

  it('cascades saveCompany rename to linked deals, contacts, and quotes', async () => {
    const user = userEvent.setup();

    function RenameProbe() {
      const { companies, deals, contacts, quotes, saveCompany } = useCrm();
      const targetCompany = companies.find((c) => c.id === 'co-1');
      const oldName = 'Alder & Finch Logistics';
      const newName = 'Alder & Finch Global';

      return (
        <div>
          <div data-testid="company-name">{targetCompany?.name ?? 'missing'}</div>
          <div data-testid="linked-old">
            {`${deals.filter((d) => d.company === oldName).length}|${contacts.filter((c) => c.company === oldName).length}|${quotes.filter((q) => q.company === oldName).length}`}
          </div>
          <div data-testid="linked-new">
            {`${deals.filter((d) => d.company === newName).length}|${contacts.filter((c) => c.company === newName).length}|${quotes.filter((q) => q.company === newName).length}`}
          </div>
          <button
            type="button"
            onClick={() => {
              if (targetCompany) {
                saveCompany({ ...targetCompany, name: newName });
              }
            }}
          >
            Rename co-1
          </button>
        </div>
      );
    }

    render(
      <SkeuoThemeProvider>
        <CrmProvider>
          <RenameProbe />
        </CrmProvider>
      </SkeuoThemeProvider>,
    );

    expect(screen.getByTestId('company-name')).toHaveTextContent(
      'Alder & Finch Logistics',
    );
    expect(screen.getByTestId('linked-old')).toHaveTextContent('1|2|1');
    expect(screen.getByTestId('linked-new')).toHaveTextContent('0|0|0');

    await user.click(screen.getByRole('button', { name: 'Rename co-1' }));

    expect(screen.getByTestId('company-name')).toHaveTextContent(
      'Alder & Finch Global',
    );
    expect(screen.getByTestId('linked-old')).toHaveTextContent('0|0|0');
    expect(screen.getByTestId('linked-new')).toHaveTextContent('1|2|1');
  });
});

describe('Gate 2 regression coverage: hydration, live quota/leaderboard sync', () => {
  it('hydrates partial/corrupt folio-crm-state-v1 cleanly without throwing and normalizes thread typing to false', async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      CRM_STORAGE_KEY,
      JSON.stringify({
        user: { name: 'Ada Lovelace', first: 'Ada' },
        stages: [{ id: 'won', prob: 12 }],
        deals: [
          {
            id: 'dl-partial',
            name: 'Partial Hydrated Deal',
            value: 'not-a-number',
            stage: 'invalid-stage',
          },
          'corrupt-non-object',
        ],
        contacts: [
          {
            id: 'ct-partial',
            name: 'Grace Hopper',
            score: 999,
            status: 'UnknownStatus',
          },
        ],
        companies: [{ id: 'co-partial', name: 'Analytical Engines', tier: 'BadTier' }],
        tasks: [{ id: 'ts-partial', title: 'Partial Hydrated Task' }],
        events: [{ id: 'ev-partial', title: 'Partial Hydrated Event' }],
        threads: [
          {
            id: 'th-partial',
            contact: 'ct-partial',
            subject: 'Hydrated Typing Check',
            typing: true,
            messages: [{ text: 'Checking partial message hydration' }],
          },
        ],
        quotes: [
          {
            id: 'qt-partial',
            company: 'Analytical Engines',
            discount: 140,
            items: [{ desc: 'Compiler Suite', qty: 0, price: 5000 }],
          },
        ],
      }),
    );

    renderApp();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Ada/i);

    await user.click(getNavButton('Inbox'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /Correspondence Inbox/i,
    );
    expect(
      screen.getByRole('heading', { name: 'Hydrated Typing Check' }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/is typing/i)).not.toBeInTheDocument();

    await waitFor(() => {
      const persisted = JSON.parse(localStorage.getItem(CRM_STORAGE_KEY) || '{}');
      expect(persisted.threads?.[0]?.typing).toBe(false);
    });
  });

  it('synchronizes Dashboard Top Performers, Reports Leaderboard, and Sidebar Q4 Team Quota on Closed won and deletion of seeded won deal dl-4', async () => {
    const user = userEvent.setup();
    renderApp();

    const sidebar = getSidebarNav();
    expect(within(sidebar).getByText('Q4 Team Quota')).toBeInTheDocument();
    expect(within(sidebar).getByText('77%')).toBeInTheDocument();
    expect(within(sidebar).getByText('$723k')).toBeInTheDocument();

    // Move Clara Sato's open deal (Meridian Omnichannel POS Sync, $58k) to Closed won
    await user.click(getNavButton('Pipeline'));
    await user.click(
      screen.getByRole('button', {
        name: 'Deal actions for Meridian Omnichannel POS Sync',
      }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Move to Closed won' }));
    expect(screen.getByText('Deal marked Closed won')).toBeInTheDocument();

    // Sidebar Q4 Team Quota increases from $723k (77%) to $781k (84%)
    expect(within(sidebar).getByText('84%')).toBeInTheDocument();
    expect(within(sidebar).getByText('$781k')).toBeInTheDocument();

    // Dashboard Top Performers reflects Clara Sato ($112k + $58k = $170k, 126%)
    await user.click(getNavButton('Dashboard'));
    const dashLeaders = document.querySelector('.dash-leaders') as HTMLElement;
    expect(dashLeaders).not.toBeNull();
    const claraDashRow = within(dashLeaders)
      .getByText('Clara Sato')
      .closest('.dash-leader-row') as HTMLElement;
    expect(claraDashRow).not.toBeNull();
    expect(within(claraDashRow).getByText('$170k')).toBeInTheDocument();
    expect(within(claraDashRow).getByText('126%')).toBeInTheDocument();

    // Reports Leaderboard reflects Clara Sato ($170k, 126% quota)
    await user.click(getNavButton('Reports'));
    const repLeaderList = document.querySelector('.rep-leader-list') as HTMLElement;
    expect(repLeaderList).not.toBeNull();
    const claraRepRow = within(repLeaderList)
      .getByText('Clara Sato')
      .closest('.rep-leader-row') as HTMLElement;
    expect(claraRepRow).not.toBeNull();
    expect(within(claraRepRow).getByText('$170k')).toBeInTheDocument();
    expect(within(claraRepRow).getByText('126% quota')).toBeInTheDocument();

    // Delete seeded won deal dl-4 (Halcyon Flight-Ops Seat Upgrade, $142k, Elena Vance)
    await user.click(getNavButton('Pipeline'));
    await user.click(
      screen.getByRole('button', {
        name: /^Halcyon Flight-Ops Seat Upgrade,/i,
      }),
    );
    const dl4Drawer = screen.getByRole('dialog', {
      name: 'Halcyon Flight-Ops Seat Upgrade',
    });
    await user.click(within(dl4Drawer).getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Deal deleted')).toBeInTheDocument();

    // Sidebar Q4 Team Quota drops by $142k ($781k -> $639k, 68%)
    expect(within(sidebar).getByText('68%')).toBeInTheDocument();
    expect(within(sidebar).getByText('$639k')).toBeInTheDocument();

    // Dashboard & Reports Leaderboard show Elena Vance reduced to historical baseline ($52k, 21%)
    await user.click(getNavButton('Dashboard'));
    const dashLeadersAfter = document.querySelector('.dash-leaders') as HTMLElement;
    expect(dashLeadersAfter).not.toBeNull();
    const elenaDashRow = within(dashLeadersAfter)
      .getByText('Elena Vance')
      .closest('.dash-leader-row') as HTMLElement;
    expect(elenaDashRow).not.toBeNull();
    expect(within(elenaDashRow).getByText('$52k')).toBeInTheDocument();
    expect(within(elenaDashRow).getByText('21%')).toBeInTheDocument();

    await user.click(getNavButton('Reports'));
    const repLeaderListAfter = document.querySelector('.rep-leader-list') as HTMLElement;
    expect(repLeaderListAfter).not.toBeNull();
    const elenaRepRow = within(repLeaderListAfter)
      .getByText('Elena Vance')
      .closest('.rep-leader-row') as HTMLElement;
    expect(elenaRepRow).not.toBeNull();
    expect(within(elenaRepRow).getByText('$52k')).toBeInTheDocument();
    expect(within(elenaRepRow).getByText('21% quota')).toBeInTheDocument();
  });
});
