import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Layers,
  LayoutGrid,
  Palette,
  RotateCcw,
  Sliders,
  Volume2,
} from 'lucide-react';
import {
  AnalogGauge,
  BusinessCard,
  CardHeader,
  Chip,
  CompanyCrest,
  Field,
  ManilaFolder,
  Odometer,
  PageHeader,
  PaperCard,
  RubberStamp,
  SegmentedControl,
  StageStepper,
  StatusTag,
  StickyNote,
  TactileButton,
  TactileCheckbox,
  TactileSlider,
  TactileToggle,
  playTactileSound,
  useSkeuoTheme,
  type CurrencyCode,
  type DeskFinish,
  type InkAccent,
  type SoundCue,
  type TactileButtonSize,
  type TactileButtonVariant,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { DashboardWidgetId } from '../types';

type KitDemoId =
  | 'TactileButton'
  | 'SegmentedControl'
  | 'TactileToggle'
  | 'TactileSlider'
  | 'AnalogGauge'
  | 'Odometer'
  | 'StickyNote'
  | 'ManilaFolder'
  | 'RubberStamp'
  | 'StageStepper'
  | 'BusinessCard';

const DEMO_LIST: KitDemoId[] = [
  'TactileButton',
  'SegmentedControl',
  'TactileToggle',
  'TactileSlider',
  'AnalogGauge',
  'Odometer',
  'StickyNote',
  'ManilaFolder',
  'RubberStamp',
  'StageStepper',
  'BusinessCard',
];

const DASHBOARD_WIDGETS: Array<{ id: DashboardWidgetId; label: string; desc: string }> = [
  { id: 'notes', label: 'Desk Sticky Notes', desc: 'Pinned reminders on top' },
  { id: 'kpis', label: 'Headline KPI Cards', desc: '4 metric cards with sparklines' },
  { id: 'revenue', label: 'Revenue Blueprint Chart', desc: 'Actual vs target line chart' },
  { id: 'quota', label: 'Quota Analog Gauge', desc: 'Brass dial & odometer readout' },
  { id: 'stages', label: 'Pipeline Stage Bars', desc: 'Value & count by stage' },
  { id: 'closing', label: 'Closing Soon', desc: 'Deals nearing target close' },
  { id: 'agenda', label: 'Today Agenda', desc: 'Upcoming calls & demos' },
  { id: 'tasks', label: 'Legal-Pad Tasks', desc: 'Quick follow-ups due' },
  { id: 'sources', label: 'Lead Sources Donut', desc: 'Channel attribution ring' },
  { id: 'leaders', label: 'Team Leaderboard', desc: 'Top AE quota attainment' },
  { id: 'activity', label: 'Desk Activity Feed', desc: 'Live event log' },
];

const SOUND_CUES: SoundCue[] = ['click', 'tick', 'paper', 'stamp', 'chime'];

const DESK_FINISHES: DeskFinish[] = ['linen', 'walnut', 'slate'];
const INK_ACCENTS: InkAccent[] = ['forest', 'navy', 'oxblood', 'plum', 'tobacco'];
const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'PKR'];

export function KitStudioPage() {
  const { prefs, setPrefs, pushToast } = useCrm();
  const {
    desk,
    accent,
    soundEnabled,
    currency,
    setDesk,
    setAccent,
    setSoundEnabled,
    setCurrency,
  } = useSkeuoTheme();

  const [selectedDemo, setSelectedDemo] = useState<KitDemoId>('AnalogGauge');
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  // Interactive prop states for playground demos
  const [btnVariant, setBtnVariant] = useState<TactileButtonVariant>('brass');
  const [btnSize, setBtnSize] = useState<TactileButtonSize>('md');
  const [btnLabel, setBtnLabel] = useState('Seal Contract');

  const [segVal, setSegVal] = useState<'draft' | 'sent' | 'signed'>('sent');
  const [toggleOn, setToggleOn] = useState(true);
  const [sliderVal, setSliderVal] = useState(64);
  const [gaugeVal, setGaugeVal] = useState(86);
  const [odoPreset, setOdoPreset] = useState('$842,500');
  const [stickyTone, setStickyTone] = useState<'yellow' | 'blue' | 'pink' | 'green'>('yellow');
  const [stickyTilt, setStickyTilt] = useState(-1.5);
  const [folderTab, setFolderTab] = useState('Q4 ENTERPRISE');
  const [stampVariant, setStampVariant] = useState<'draft' | 'postmark' | 'approved' | 'declined'>('approved');
  const [stampLabel, setStampLabel] = useState('APPROVED');
  const [stepIdx, setStepIdx] = useState(2);
  const [cardCompact, setCardCompact] = useState(false);

  const snippet = useMemo(() => {
    switch (selectedDemo) {
      case 'TactileButton':
        return `<TactileButton variant="${btnVariant}" size="${btnSize}">\n  ${btnLabel}\n</TactileButton>`;
      case 'SegmentedControl':
        return `<SegmentedControl\n  items={[\n    { key: 'draft', label: 'Draft', count: 2 },\n    { key: 'sent', label: 'Sent', count: 4 },\n    { key: 'signed', label: 'Signed', count: 6 },\n  ]}\n  value="${segVal}"\n  onChange={setValue}\n/>`;
      case 'TactileToggle':
        return `<TactileToggle\n  on={${toggleOn}}\n  onChange={setOn}\n  label="${toggleOn ? 'Desk chimes enabled' : 'Silent mode'}"\n/>`;
      case 'TactileSlider':
        return `<TactileSlider\n  value={${sliderVal}}\n  min={0}\n  max={100}\n  onChange={setVal}\n  label="Win probability"\n/>`;
      case 'AnalogGauge':
        return `<AnalogGauge\n  value={${gaugeVal}}\n  max={120}\n  unit="%"\n  size={180}\n  label="Quota Attainment"\n/>`;
      case 'Odometer':
        return `<Odometer text="${odoPreset}" size="lg" />`;
      case 'StickyNote':
        return `<StickyNote tone="${stickyTone}" tiltDeg={${stickyTilt}}>\n  <strong>Follow up with Nora</strong>\n  <p>Confirm Section 4.2 MSA redlines before 3 PM.</p>\n</StickyNote>`;
      case 'ManilaFolder':
        return `<ManilaFolder\n  tabLabel="${folderTab}"\n  header={<strong>Alder &amp; Finch Logistics</strong>}\n  footer={<span>91% Account Health · Chicago, IL</span>}\n>\n  <p>2 active opportunities · $124k open pipeline</p>\n</ManilaFolder>`;
      case 'RubberStamp':
        return `<RubberStamp\n  variant="${stampVariant}"\n  label="${stampLabel}"\n  sublabel="DEC 2026"\n  code="FOLIO-101"\n/>`;
      case 'StageStepper':
        return `<StageStepper\n  steps={[\n    { id: 'lead', label: 'Lead' },\n    { id: 'qualified', label: 'Qualified' },\n    { id: 'proposal', label: 'Proposal' },\n    { id: 'negotiation', label: 'Negotiation' },\n    { id: 'won', label: 'Won' },\n  ]}\n  activeIndex={${stepIdx}}\n  onSelect={handleStage}\n/>`;
      case 'BusinessCard':
        return `<BusinessCard\n  companyCrest={<CompanyCrest name="Alder & Finch" size={26} />}\n  companyName="Alder & Finch"\n  statusBadge={<StatusTag tone="green">Customer</StatusTag>}\n  name="Nora Alvarez"\n  title="VP of Operations"\n  compact={${cardCompact}}\n  lines={<span>nora.alvarez@alderfinch.com</span>}\n/>`;
    }
  }, [
    selectedDemo,
    btnVariant,
    btnSize,
    btnLabel,
    segVal,
    toggleOn,
    sliderVal,
    gaugeVal,
    odoPreset,
    stickyTone,
    stickyTilt,
    folderTab,
    stampVariant,
    stampLabel,
    stepIdx,
    cardCompact,
  ]);

  const handleCopySnippet = async () => {
    let ok = false;
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(snippet);
        ok = true;
      } catch {
        ok = false;
      }
    }
    if (!ok && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = snippet;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    playTactileSound('click', soundEnabled);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopied(true);
    copyTimerRef.current = window.setTimeout(() => {
      setCopied(false);
      copyTimerRef.current = null;
    }, 1800);
    pushToast({
      title: ok ? 'Copied TSX snippet' : 'Snippet ready',
      body: ok
        ? `${selectedDemo} JSX copied to clipboard.`
        : 'Clipboard blocked — select text from the preview block.',
    });
  };

  const toggleWidget = (id: DashboardWidgetId) => {
    setPrefs((prev) => {
      const hidden = new Set(prev.hiddenWidgets);
      if (hidden.has(id)) {
        hidden.delete(id);
      } else {
        hidden.add(id);
      }
      return { ...prev, hiddenWidgets: Array.from(hidden) };
    });
  };

  const stepList = [
    { id: 'lead', label: 'Lead' },
    { id: 'qualified', label: 'Qualified' },
    { id: 'proposal', label: 'Proposal' },
    { id: 'negotiation', label: 'Negotiation' },
    { id: 'won', label: 'Won' },
  ];

  return (
    <div>
      <PageHeader
        title="Folio Kit Studio"
        inkFromWordIndex={2}
        subtitle="Interactive playground for reusable src/kit primitives, materials, audio cues & dashboard widgets"
      />

      <div className="ks-grid">
        {/* Component Playground */}
        <PaperCard>
          <CardHeader
            icon={<Layers size={16} />}
            title="Component Playground"
            subtitle="Inspect live skeuomorphic components and copy ready-to-use TSX"
          />

          <div className="ks-playground-tabs" role="tablist" aria-label="Kit components">
            {DEMO_LIST.map((id) => (
              <Chip
                key={id}
                active={selectedDemo === id}
                onClick={() => setSelectedDemo(id)}
              >
                {id}
              </Chip>
            ))}
          </div>

          {/* Live Stage */}
          <div className="ks-stage">
            {selectedDemo === 'TactileButton' && (
              <TactileButton variant={btnVariant} size={btnSize}>
                {btnLabel || 'Action'}
              </TactileButton>
            )}

            {selectedDemo === 'SegmentedControl' && (
              <SegmentedControl
                value={segVal}
                onChange={setSegVal}
                items={[
                  { key: 'draft', label: 'Draft', count: 2 },
                  { key: 'sent', label: 'Sent', count: 4 },
                  { key: 'signed', label: 'Signed', count: 6 },
                ]}
              />
            )}

            {selectedDemo === 'TactileToggle' && (
              <TactileToggle
                on={toggleOn}
                onChange={setToggleOn}
                label={toggleOn ? 'Desk chimes enabled' : 'Silent mode'}
              />
            )}

            {selectedDemo === 'TactileSlider' && (
              <div style={{ width: 'min(360px, 100%)' }}>
                <TactileSlider
                  value={sliderVal}
                  min={0}
                  max={100}
                  onChange={setSliderVal}
                  label="Win probability"
                />
                <div
                  className="sk-mono"
                  style={{ textAlign: 'center', marginTop: 8, fontWeight: 700 }}
                >
                  {sliderVal}%
                </div>
              </div>
            )}

            {selectedDemo === 'AnalogGauge' && (
              <AnalogGauge
                value={gaugeVal}
                max={120}
                unit="%"
                size={180}
                label="Quota Attainment"
                marks={[0, 30, 60, 90, 120]}
              />
            )}

            {selectedDemo === 'Odometer' && (
              <Odometer text={odoPreset} size="lg" />
            )}

            {selectedDemo === 'StickyNote' && (
              <div style={{ width: 'min(270px, 100%)' }}>
                <StickyNote tone={stickyTone} tiltDeg={stickyTilt}>
                  <strong style={{ display: 'block', marginBottom: 4 }}>
                    Follow up with Nora
                  </strong>
                  <span style={{ fontSize: 13 }}>
                    Confirm Section 4.2 MSA redlines before 3 PM.
                  </span>
                </StickyNote>
              </div>
            )}

            {selectedDemo === 'ManilaFolder' && (
              <div style={{ width: 'min(340px, 100%)' }}>
                <ManilaFolder
                  tabLabel={folderTab || 'ACCOUNT'}
                  header={<strong>Alder &amp; Finch Logistics</strong>}
                  footer={
                    <span className="sk-mono" style={{ fontSize: 11 }}>
                      91% Account Health · Chicago, IL
                    </span>
                  }
                >
                  <div style={{ fontSize: 12.5 }}>
                    2 active opportunities · $124k open pipeline
                  </div>
                </ManilaFolder>
              </div>
            )}

            {selectedDemo === 'RubberStamp' && (
              <RubberStamp
                key={`${stampVariant}-${stampLabel}`}
                variant={stampVariant}
                label={stampLabel || 'STAMP'}
                sublabel="DEC 2026"
                code="FOLIO-101"
              />
            )}

            {selectedDemo === 'StageStepper' && (
              <div style={{ width: '100%' }}>
                <StageStepper
                  steps={stepList}
                  activeIndex={stepIdx}
                  onSelect={(id) => {
                    const idx = stepList.findIndex((s) => s.id === id);
                    if (idx >= 0) setStepIdx(idx);
                  }}
                />
              </div>
            )}

            {selectedDemo === 'BusinessCard' && (
              <div style={{ width: 'min(340px, 100%)' }}>
                <BusinessCard
                  companyCrest={<CompanyCrest name="Alder & Finch" size={26} />}
                  companyName="Alder & Finch"
                  statusBadge={<StatusTag tone="green">Customer</StatusTag>}
                  name="Nora Alvarez"
                  title="VP of Operations"
                  compact={cardCompact}
                  lines={<span>nora.alvarez@alderfinch.com</span>}
                />
              </div>
            )}
          </div>

          {/* Prop Controls */}
          <div className="ks-controls">
            {selectedDemo === 'TactileButton' && (
              <>
                <Field label="Variant">
                  <select
                    className="sk-select"
                    value={btnVariant}
                    onChange={(e) =>
                      setBtnVariant(e.target.value as TactileButtonVariant)
                    }
                  >
                    <option value="default">default</option>
                    <option value="solid">solid</option>
                    <option value="brass">brass</option>
                    <option value="dark">dark</option>
                    <option value="danger">danger</option>
                    <option value="ghost">ghost</option>
                  </select>
                </Field>
                <Field label="Size">
                  <select
                    className="sk-select"
                    value={btnSize}
                    onChange={(e) =>
                      setBtnSize(e.target.value as TactileButtonSize)
                    }
                  >
                    <option value="tiny">tiny</option>
                    <option value="sm">sm</option>
                    <option value="md">md</option>
                    <option value="lg">lg</option>
                  </select>
                </Field>
                <div className="crm-form-span2">
                  <Field label="Label">
                    <input
                      className="sk-input"
                      value={btnLabel}
                      onChange={(e) => setBtnLabel(e.target.value)}
                    />
                  </Field>
                </div>
              </>
            )}

            {selectedDemo === 'AnalogGauge' && (
              <div className="crm-form-span2">
                <Field label={`Gauge Value (${gaugeVal}%)`} asDiv>
                  <TactileSlider
                    value={gaugeVal}
                    min={0}
                    max={120}
                    onChange={setGaugeVal}
                    label="Analog gauge value"
                  />
                </Field>
              </div>
            )}

            {selectedDemo === 'Odometer' && (
              <div className="crm-form-span2">
                <Field label="Preset Readout" asDiv>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {['$842,500', '$1.28M', '94.6%', '148 touches'].map((p) => (
                      <Chip
                        key={p}
                        active={odoPreset === p}
                        onClick={() => setOdoPreset(p)}
                      >
                        {p}
                      </Chip>
                    ))}
                  </div>
                </Field>
              </div>
            )}

            {selectedDemo === 'StickyNote' && (
              <>
                <Field label="Paper Tone">
                  <select
                    className="sk-select"
                    value={stickyTone}
                    onChange={(e) =>
                      setStickyTone(
                        e.target.value as 'yellow' | 'blue' | 'pink' | 'green',
                      )
                    }
                  >
                    <option value="yellow">yellow</option>
                    <option value="blue">blue</option>
                    <option value="pink">pink</option>
                    <option value="green">green</option>
                  </select>
                </Field>
                <Field label={`Tilt (${stickyTilt} deg)`} asDiv>
                  <TactileSlider
                    value={stickyTilt}
                    min={-4}
                    max={4}
                    step={0.5}
                    onChange={setStickyTilt}
                    label="Sticky tilt"
                  />
                </Field>
              </>
            )}

            {selectedDemo === 'ManilaFolder' && (
              <div className="crm-form-span2">
                <Field label="Tab Label">
                  <input
                    className="sk-input"
                    value={folderTab}
                    onChange={(e) => setFolderTab(e.target.value)}
                  />
                </Field>
              </div>
            )}

            {selectedDemo === 'RubberStamp' && (
              <>
                <Field label="Variant">
                  <select
                    className="sk-select"
                    value={stampVariant}
                    onChange={(e) =>
                      setStampVariant(
                        e.target.value as
                          | 'draft'
                          | 'postmark'
                          | 'approved'
                          | 'declined',
                      )
                    }
                  >
                    <option value="draft">draft</option>
                    <option value="postmark">postmark</option>
                    <option value="approved">approved</option>
                    <option value="declined">declined</option>
                  </select>
                </Field>
                <Field label="Stamp Text">
                  <input
                    className="sk-input"
                    value={stampLabel}
                    onChange={(e) => setStampLabel(e.target.value)}
                  />
                </Field>
              </>
            )}

            {selectedDemo === 'StageStepper' && (
              <div className="crm-form-span2">
                <Field label={`Active Stage (${stepList[stepIdx]?.label})`} asDiv>
                  <TactileSlider
                    value={stepIdx}
                    min={0}
                    max={stepList.length - 1}
                    onChange={setStepIdx}
                    label="Active stage index"
                  />
                </Field>
              </div>
            )}

            {selectedDemo === 'BusinessCard' && (
              <div className="crm-form-span2">
                <TactileToggle
                  on={cardCompact}
                  onChange={setCardCompact}
                  label="Compact cardstock padding"
                />
              </div>
            )}
          </div>

          {/* TSX Snippet + Copy */}
          <div className="ks-snippet-wrap">
            <div className="ks-snippet-hd">
              <span>TSX Usage Snippet</span>
              <TactileButton
                size="tiny"
                variant="brass"
                onClick={handleCopySnippet}
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                {copied ? 'Copied' : 'Copy TSX Snippet'}
              </TactileButton>
            </div>
            <pre className="ks-snippet-pre">{snippet}</pre>
          </div>
        </PaperCard>

        {/* Right Column: Theme Inspector + Dashboard Widget Customizer */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <PaperCard>
            <CardHeader
              icon={<Palette size={16} />}
              title="Theme & Material Inspector"
              subtitle="Live desk finish, ink accent, currency & soundboard"
            />

            <div className="crm-form">
              <Field label="Desk Finish" asDiv>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {DESK_FINISHES.map((d) => (
                    <Chip key={d} active={desk === d} onClick={() => setDesk(d)}>
                      {d}
                    </Chip>
                  ))}
                </div>
              </Field>

              <Field label="Ink Accent" asDiv>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {INK_ACCENTS.map((a) => (
                    <Chip
                      key={a}
                      active={accent === a}
                      onClick={() => setAccent(a)}
                    >
                      {a}
                    </Chip>
                  ))}
                </div>
              </Field>

              <Field label="Currency" asDiv>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {CURRENCIES.map((c) => (
                    <Chip
                      key={c}
                      active={currency === c}
                      onClick={() => setCurrency(c)}
                    >
                      {c}
                    </Chip>
                  ))}
                </div>
              </Field>

              <Field label="Tactile Soundboard" asDiv>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <TactileToggle
                    on={soundEnabled}
                    onChange={setSoundEnabled}
                    label={soundEnabled ? 'Sounds active' : 'Sounds muted'}
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {SOUND_CUES.map((cue) => (
                      <TactileButton
                        key={cue}
                        size="tiny"
                        onClick={() => playTactileSound(cue, true)}
                      >
                        <Volume2 size={11} /> {cue}
                      </TactileButton>
                    ))}
                  </div>
                </div>
              </Field>
            </div>
          </PaperCard>

          <PaperCard>
            <CardHeader
              icon={<LayoutGrid size={16} />}
              title="Customize Dashboard Widgets"
              subtitle={`${DASHBOARD_WIDGETS.length - prefs.hiddenWidgets.length} of ${DASHBOARD_WIDGETS.length} visible on Dashboard`}
              actions={
                prefs.hiddenWidgets.length > 0 ? (
                  <TactileButton
                    size="tiny"
                    onClick={() => setPrefs({ hiddenWidgets: [] })}
                  >
                    <RotateCcw size={11} /> Restore all widgets
                  </TactileButton>
                ) : (
                  <Sliders size={15} color="var(--muted)" />
                )
              }
            />

            <div className="ks-widget-grid">
              {DASHBOARD_WIDGETS.map((w) => {
                const visible = !prefs.hiddenWidgets.includes(w.id);
                return (
                  <div key={w.id} className="ks-widget-item">
                    <TactileCheckbox
                      checked={visible}
                      onChange={() => toggleWidget(w.id)}
                      label={w.label}
                    />
                  </div>
                );
              })}
            </div>
          </PaperCard>
        </div>
      </div>
    </div>
  );
}
