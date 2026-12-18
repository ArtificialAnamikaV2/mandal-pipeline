import { useState } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  ActivityHeatmap,
  AnalogGauge,
  BlueprintLineChart,
  CommandPalette,
  DataLedger,
  Drawer,
  GroupedBarChart,
  LegalPad,
  ManilaFolder,
  Modal,
  Odometer,
  RubberStamp,
  SearchWell,
  SegmentedControl,
  SkeuoThemeProvider,
  Sparkline,
  StageStepper,
  StickyNote,
  TactileButton,
  TactileCheckbox,
  TactileDonutChart,
  TactileSlider,
  TactileToggle,
  parseIsoDate,
  playTactileSound,
  useSkeuoTheme,
  type CommandPaletteEntry,
  type LedgerColumn,
} from '../kit';

function ThemeProbe() {
  const {
    desk,
    accent,
    reducedMotion,
    soundEnabled,
    currency,
    setDesk,
    setAccent,
    setReducedMotion,
    setSoundEnabled,
    setCurrency,
    formatMoney,
    formatCompactMoney,
  } = useSkeuoTheme();

  return (
    <div>
      <div data-testid="theme-state">
        {`${desk}|${accent}|${reducedMotion}|${soundEnabled}|${currency}`}
      </div>
      <div data-testid="money-full">{formatMoney(12500)}</div>
      <div data-testid="money-compact">{formatCompactMoney(125000)}</div>
      <button type="button" onClick={() => setDesk('walnut')}>
        Desk Walnut
      </button>
      <button type="button" onClick={() => setDesk('slate')}>
        Desk Slate
      </button>
      <button type="button" onClick={() => setAccent('oxblood')}>
        Accent Oxblood
      </button>
      <button type="button" onClick={() => setReducedMotion(true)}>
        Reduce Motion
      </button>
      <button type="button" onClick={() => setSoundEnabled(true)}>
        Enable Sound
      </button>
      <button type="button" onClick={() => setCurrency('EUR')}>
        Currency EUR
      </button>
      <button type="button" onClick={() => setCurrency('PKR')}>
        Currency PKR
      </button>
    </div>
  );
}

describe('src/kit ThemeProvider & formatters', () => {
  it('syncs desk, accent, motion, sound, and reactive currency formatting', async () => {
    const user = userEvent.setup();
    render(
      <SkeuoThemeProvider>
        <ThemeProbe />
      </SkeuoThemeProvider>,
    );

    expect(document.documentElement.dataset.desk).toBe('linen');
    expect(document.documentElement.dataset.accent).toBe('forest');
    expect(document.documentElement.dataset.motion).toBe('full');
    expect(screen.getByTestId('money-full')).toHaveTextContent('$12,500');
    expect(screen.getByTestId('money-compact')).toHaveTextContent('$125k');

    await user.click(screen.getByRole('button', { name: 'Desk Walnut' }));
    expect(document.documentElement.dataset.desk).toBe('walnut');
    expect(localStorage.getItem('folio-desk')).toBe('walnut');

    await user.click(screen.getByRole('button', { name: 'Desk Slate' }));
    expect(document.documentElement.dataset.desk).toBe('slate');

    await user.click(screen.getByRole('button', { name: 'Accent Oxblood' }));
    expect(document.documentElement.dataset.accent).toBe('oxblood');
    expect(localStorage.getItem('folio-accent')).toBe('oxblood');

    await user.click(screen.getByRole('button', { name: 'Reduce Motion' }));
    expect(document.documentElement.dataset.motion).toBe('reduced');

    await user.click(screen.getByRole('button', { name: 'Enable Sound' }));
    expect(localStorage.getItem('folio-sound')).toBe('true');

    await user.click(screen.getByRole('button', { name: 'Currency EUR' }));
    expect(screen.getByTestId('money-full')).toHaveTextContent('€12,500');
    expect(screen.getByTestId('money-compact')).toHaveTextContent('€125k');

    await user.click(screen.getByRole('button', { name: 'Currency PKR' }));
    expect(screen.getByTestId('money-full')).toHaveTextContent('Rs 12,500');
    expect(screen.getByTestId('money-compact')).toHaveTextContent('Rs 125k');
  });
});

describe('src/kit interactive controls', () => {
  it('renders TactileButton variants, pressed state, and handles click', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <SkeuoThemeProvider>
        <TactileButton variant="brass" size="lg" pressed onClick={onClick}>
          Seal Contract
        </TactileButton>
      </SkeuoThemeProvider>,
    );

    const btn = screen.getByRole('button', { name: 'Seal Contract' });
    expect(btn).toHaveClass('sk-btn--brass', 'sk-btn--lg', 'is-pressed');
    expect(btn).toHaveAttribute('aria-pressed', 'true');
    await user.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('switches SegmentedControl options with radio semantics', async () => {
    const user = userEvent.setup();
    function Harness() {
      const [val, setVal] = useState<'draft' | 'sent' | 'signed'>('draft');
      return (
        <SegmentedControl
          label="Quote stage"
          value={val}
          onChange={setVal}
          items={[
            { key: 'draft', label: 'Draft', count: 2 },
            { key: 'sent', label: 'Sent', count: 4 },
            { key: 'signed', label: 'Signed', count: 1 },
          ]}
        />
      );
    }

    render(
      <SkeuoThemeProvider>
        <Harness />
      </SkeuoThemeProvider>,
    );

    const draft = screen.getByRole('radio', { name: /Draft/i });
    const sent = screen.getByRole('radio', { name: /Sent/i });
    expect(draft).toHaveAttribute('aria-checked', 'true');
    expect(sent).toHaveAttribute('aria-checked', 'false');

    await user.click(sent);
    expect(sent).toHaveAttribute('aria-checked', 'true');
    expect(draft).toHaveAttribute('aria-checked', 'false');
  });

  it('toggles TactileToggle, TactileCheckbox (including mixed), TactileSlider, and SearchWell', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onCheck = vi.fn();
    const onSlide = vi.fn();
    const onSearch = vi.fn();

    render(
      <SkeuoThemeProvider>
        <TactileToggle on={false} onChange={onToggle} label="Desk chimes" />
        <TactileCheckbox
          checked={false}
          mixed
          onChange={onCheck}
          label="Select all"
        />
        <TactileSlider value={40} min={0} max={100} onChange={onSlide} label="Probability" />
        <SearchWell value="Alder" onChange={onSearch} placeholder="Search records..." />
      </SkeuoThemeProvider>,
    );

    const toggle = screen.getByRole('switch', { name: 'Desk chimes' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(onToggle).toHaveBeenCalledWith(true);

    const checkbox = screen.getByRole('checkbox', { name: 'Select all' });
    expect(checkbox).toHaveAttribute('aria-checked', 'mixed');
    await user.click(checkbox);
    expect(onCheck).toHaveBeenCalledWith(true);

    const slider = screen.getByRole('slider', { name: 'Probability' });
    fireEvent.change(slider, { target: { value: '75' } });
    expect(onSlide).toHaveBeenCalledWith(75);

    const searchbox = screen.getByRole('searchbox', { name: 'Search records...' });
    expect(searchbox).toHaveValue('Alder');
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onSearch).toHaveBeenCalledWith('');
  });
});

describe('src/kit instruments & material surfaces', () => {
  it('renders AnalogGauge meter semantics and dynamic Odometer digit rolls', async () => {
    const { rerender } = render(
      <SkeuoThemeProvider defaultReducedMotion>
        <AnalogGauge value={86} max={120} unit="%" label="Quota Attainment" />
        <Odometer text="$125" size="lg" />
      </SkeuoThemeProvider>,
    );

    const gauge = screen.getByRole('meter', { name: 'Quota Attainment' });
    expect(gauge).toHaveAttribute('aria-valuenow', '86');
    expect(gauge).toHaveAttribute('aria-valuemax', '120');
    expect(gauge).toHaveAttribute('aria-valuetext', '86%');

    const odo = screen.getByRole('status', { name: '$125' });
    const stripsBefore = odo.querySelectorAll('.sk-odo-strip');
    expect(stripsBefore).toHaveLength(3);
    expect(stripsBefore[0]).toHaveStyle({ transform: 'translateY(-10%)' });
    expect(stripsBefore[2]).toHaveStyle({ transform: 'translateY(-50%)' });

    rerender(
      <SkeuoThemeProvider defaultReducedMotion>
        <AnalogGauge value={102} max={120} unit="%" label="Quota Attainment" />
        <Odometer text="$490" size="lg" />
      </SkeuoThemeProvider>,
    );

    const odoAfter = screen.getByRole('status', { name: '$490' });
    const stripsAfter = odoAfter.querySelectorAll('.sk-odo-strip');
    expect(stripsAfter[0]).toHaveStyle({ transform: 'translateY(-40%)' });
    expect(stripsAfter[1]).toHaveStyle({ transform: 'translateY(-90%)' });
    expect(stripsAfter[2]).toHaveStyle({ transform: 'translateY(-0%)' });
  });

  it('renders RubberStamp, StageStepper, ManilaFolder, StickyNote, and LegalPad', async () => {
    const user = userEvent.setup();
    const onSelectStage = vi.fn();
    const onFolderClick = vi.fn();

    render(
      <SkeuoThemeProvider>
        <RubberStamp variant="approved" label="ACCEPTED" sublabel="DEC 2026" code="QT-101" />
        <StageStepper
          activeIndex={1}
          onSelect={onSelectStage}
          steps={[
            { id: 'lead', label: 'Lead' },
            { id: 'qualified', label: 'Qualified' },
            { id: 'proposal', label: 'Proposal' },
          ]}
        />
        <ManilaFolder
          tabLabel="ENT · 450"
          header={<strong>Alder &amp; Finch</strong>}
          footer={<span>91% health</span>}
          onClick={onFolderClick}
        >
          <span>2 open deals</span>
        </ManilaFolder>
        <StickyNote tone="pink" tiltDeg={1.5}>
          <span>Gone quiet reminder</span>
        </StickyNote>
        <LegalPad brandLabel="FOLIO · PAD 14">
          <span>Call Nora Alvarez</span>
        </LegalPad>
      </SkeuoThemeProvider>,
    );

    expect(screen.getByRole('status', { name: 'ACCEPTED DEC 2026' })).toBeInTheDocument();

    const qualifiedStep = screen.getByRole('button', { name: 'Qualified' });
    expect(qualifiedStep).toHaveAttribute('aria-current', 'step');
    await user.click(screen.getByRole('button', { name: 'Proposal' }));
    expect(onSelectStage).toHaveBeenCalledWith('proposal');

    const folder = screen.getByRole('button', { name: /ENT · 450/i });
    await user.click(folder);
    expect(onFolderClick).toHaveBeenCalledTimes(1);

    expect(screen.getByText('Gone quiet reminder')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'FOLIO · PAD 14' })).toBeInTheDocument();
  });
});

describe('src/kit DataLedger, Overlays & Sound Engine', () => {
  interface Row {
    id: string;
    name: string;
    amount: number;
  }

  it('supports DataLedger sorting, multi-select, mixed state, and bulk actions', async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const onBulkDelete = vi.fn();

    const rows: Row[] = [
      { id: 'r1', name: 'Alder', amount: 1200 },
      { id: 'r2', name: 'Northstar', amount: 8500 },
    ];
    const columns: LedgerColumn<Row>[] = [
      { key: 'name', label: 'Account', sortable: true, render: (r) => r.name },
      { key: 'amount', label: 'Amount', sortable: true, align: 'right', render: (r) => `$${r.amount}` },
    ];

    function Harness() {
      const [selectedIds, setSelectedIds] = useState<string[]>([]);
      return (
        <DataLedger
          rows={rows}
          rowKey={(r) => r.id}
          columns={columns}
          sort={{ key: 'amount', dir: -1 }}
          onSort={onSort}
          selectable
          selectedIds={selectedIds}
          onSelectionChange={setSelectedIds}
          bulkActions={
            <TactileButton size="tiny" onClick={() => onBulkDelete(selectedIds)}>
              Delete selected
            </TactileButton>
          }
        />
      );
    }

    render(
      <SkeuoThemeProvider>
        <Harness />
      </SkeuoThemeProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Account' }));
    expect(onSort).toHaveBeenCalledWith('name');

    const row1Check = screen.getByRole('checkbox', { name: 'Select row r1' });
    await user.click(row1Check);

    const headerCheck = screen.getByRole('checkbox', { name: 'Select all rows' });
    expect(headerCheck).toHaveAttribute('aria-checked', 'mixed');

    const bulkBar = screen.getByRole('region', { name: 'Bulk actions' });
    expect(within(bulkBar).getByText('1 selected')).toBeInTheDocument();

    await user.click(within(bulkBar).getByRole('button', { name: 'Delete selected' }));
    expect(onBulkDelete).toHaveBeenCalledWith(['r1']);
  });

  it('handles Modal, Drawer, and CommandPalette search + keyboard + Escape', async () => {
    const user = userEvent.setup();
    const onCloseModal = vi.fn();
    const onCloseDrawer = vi.fn();
    const onClosePalette = vi.fn();
    const onSelectAlpha = vi.fn();
    const onSelectBeta = vi.fn();

    const paletteItems: CommandPaletteEntry[] = [
      { id: 'a', group: 'Pages', label: 'Pipeline Board', onSelect: onSelectAlpha },
      { id: 'b', group: 'Deals', label: 'Alder Global Routing', hint: '$124k', onSelect: onSelectBeta },
    ];

    const { rerender } = render(
      <SkeuoThemeProvider>
        <Modal open onClose={onCloseModal} title="Create Deal">
          <span>Modal Content</span>
        </Modal>
      </SkeuoThemeProvider>,
    );

    expect(screen.getByRole('dialog', { name: 'Create Deal' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(onCloseModal).toHaveBeenCalledTimes(1);

    rerender(
      <SkeuoThemeProvider>
        <Drawer open onClose={onCloseDrawer} title="Deal Dossier">
          <span>Drawer Content</span>
        </Drawer>
      </SkeuoThemeProvider>,
    );

    expect(screen.getByRole('dialog', { name: 'Deal Dossier' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close drawer' }));
    expect(onCloseDrawer).toHaveBeenCalledTimes(1);

    rerender(
      <SkeuoThemeProvider>
        <CommandPalette open onClose={onClosePalette} items={paletteItems} />
      </SkeuoThemeProvider>,
    );

    const searchInput = screen.getByRole('searchbox');
    await user.type(searchInput, 'Alder');
    expect(screen.queryByRole('option', { name: /Pipeline Board/i })).not.toBeInTheDocument();
    expect(screen.getByRole('option', { name: /Alder Global Routing/i })).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(onSelectBeta).toHaveBeenCalledTimes(1);
    expect(onClosePalette).toHaveBeenCalledTimes(1);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(onClosePalette).toHaveBeenCalledTimes(2));
  });

  it('executes playTactileSound safely with absent or mocked AudioContext', () => {
    expect(() => playTactileSound('click', false)).not.toThrow();
    expect(() => playTactileSound('stamp', true)).not.toThrow();

    const startMock = vi.fn();
    const stopMock = vi.fn();
    const connectMock = vi.fn();
    const fakeParam = {
      value: 0,
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    };

    class MockAudioContext {
      state = 'running';
      currentTime = 0;
      sampleRate = 44100;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      createOscillator = vi.fn(() => ({
        type: 'sine',
        frequency: fakeParam,
        connect: connectMock,
        start: startMock,
        stop: stopMock,
      }));
      createGain = vi.fn(() => ({
        gain: fakeParam,
        connect: connectMock,
      }));
      createBuffer = vi.fn((_ch: number, len: number) => ({
        getChannelData: () => new Float32Array(len),
      }));
      createBufferSource = vi.fn(() => ({
        buffer: null,
        connect: connectMock,
        start: startMock,
        stop: stopMock,
      }));
      createBiquadFilter = vi.fn(() => ({
        type: 'bandpass',
        frequency: fakeParam,
        Q: fakeParam,
        connect: connectMock,
      }));
    }

    const origAudio = window.AudioContext;
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: MockAudioContext,
    });

    try {
      expect(() => playTactileSound('click', true)).not.toThrow();
      expect(() => playTactileSound('stamp', true)).not.toThrow();
      expect(() => playTactileSound('paper', true)).not.toThrow();
      expect(() => playTactileSound('tick', true)).not.toThrow();
      expect(() => playTactileSound('chime', true)).not.toThrow();
      expect(startMock).toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'AudioContext', {
        configurable: true,
        writable: true,
        value: origAudio,
      });
    }
  });
});

describe('src/kit regression coverage (standalone, parseIsoDate, Odometer animation)', () => {
  it('renders AnalogGauge, Odometer, and Charts standalone without <SkeuoThemeProvider>', () => {
    const { container } = render(
      <div>
        <AnalogGauge value={72} max={100} unit="%" label="Standalone Gauge" />
        <Odometer text="$98k" />
        <BlueprintLineChart
          labels={['Oct', 'Nov', 'Dec']}
          series={[
            { key: 'rev', label: 'Revenue', values: [120, 150, 190], color: '#2f6b4f', area: true },
            { key: 'tgt', label: 'Target', values: [130, 145, 175], color: '#8e3a30', dashed: true },
          ]}
        />
        <GroupedBarChart
          data={[
            { label: 'Oct', created: 8, won: 3 },
            { label: 'Nov', created: 11, won: 5 },
          ]}
          keys={[
            { key: 'created', label: 'Created', color: '#35598f' },
            { key: 'won', label: 'Won', color: '#2f6b4f' },
          ]}
        />
        <TactileDonutChart
          data={[
            { label: 'Inbound', value: 60, color: '#2f6b4f' },
            { label: 'Referral', value: 40, color: '#8a5a2b' },
          ]}
        />
        <Sparkline values={[12, 18, 14, 26]} />
        <ActivityHeatmap weeks={[[1, 2, 0, 3, 4, 1, 0]]} caption="Standalone heatmap" />
      </div>,
    );

    expect(screen.getByRole('meter', { name: 'Standalone Gauge' })).toHaveAttribute(
      'aria-valuenow',
      '72',
    );
    expect(screen.getByRole('status', { name: '$98k' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Blueprint line chart' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Grouped bar chart' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Donut breakdown chart' })).toBeInTheDocument();
    expect(container.querySelector('svg.sk-sparkline')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Standalone heatmap' })).toBeInTheDocument();
  });

  it('handles undefined and invalid date strings safely in parseIsoDate without throwing', () => {
    const now = new Date();

    const fromUndefined = parseIsoDate(undefined as unknown as string);
    expect(Number.isNaN(fromUndefined.getTime())).toBe(false);
    expect(fromUndefined.getFullYear()).toBe(now.getFullYear());
    expect(fromUndefined.getMonth()).toBe(now.getMonth());
    expect(fromUndefined.getDate()).toBe(now.getDate());

    for (const bad of ['', '   ', 'not-a-date', '2026-02-31', '2026-13-45']) {
      const parsed = parseIsoDate(bad);
      expect(Number.isNaN(parsed.getTime())).toBe(false);
      expect(parsed.getFullYear()).toBe(now.getFullYear());
    }

    const valid = parseIsoDate('2026-05-14');
    expect(valid.getFullYear()).toBe(2026);
    expect(valid.getMonth()).toBe(4);
    expect(valid.getDate()).toBe(14);
  });

  it('animates and updates Odometer drum strips cleanly when reducedMotion is false', async () => {
    const { rerender } = render(
      <SkeuoThemeProvider defaultReducedMotion={false}>
        <Odometer text="$125" delayMs={20} size="lg" />
      </SkeuoThemeProvider>,
    );

    const odo = screen.getByRole('status', { name: '$125' });
    expect(odo).not.toHaveClass('sk-odo--instant');

    await waitFor(() => {
      const strips = odo.querySelectorAll('.sk-odo-strip');
      expect(strips).toHaveLength(3);
      expect(strips[0]).toHaveStyle({ transform: 'translateY(-10%)' });
      expect(strips[1]).toHaveStyle({ transform: 'translateY(-20%)' });
      expect(strips[2]).toHaveStyle({ transform: 'translateY(-50%)' });
    });

    rerender(
      <SkeuoThemeProvider defaultReducedMotion={false}>
        <Odometer text="$490" delayMs={20} size="lg" />
      </SkeuoThemeProvider>,
    );

    const odoUpdated = screen.getByRole('status', { name: '$490' });
    await waitFor(() => {
      const strips = odoUpdated.querySelectorAll('.sk-odo-strip');
      expect(strips[0]).toHaveStyle({ transform: 'translateY(-40%)' });
      expect(strips[1]).toHaveStyle({ transform: 'translateY(-90%)' });
      expect(strips[2]).toHaveStyle({ transform: 'translateY(-0%)' });
    });
  });
});
