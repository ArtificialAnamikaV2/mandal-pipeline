import { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Copy,
  Edit3,
  FileSpreadsheet,
  Percent,
  Plus,
  Printer,
  RotateCcw,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  EmptyState,
  KpiCard,
  LetterheadSheet,
  PageHeader,
  RubberStamp,
  SearchWell,
  SegmentedControl,
  StatusTag,
  TactileButton,
  diffDaysFromToday,
  formatDateShort,
  useSkeuoTheme,
  type Tone,
} from '../../kit';
import { useCrm } from '../store/CrmContext';
import type { Quote } from '../types';

type QuoteStatusFilter = 'All' | Quote['status'];

const QUOTE_STATUS_TONE: Record<Quote['status'], Tone> = {
  Draft: 'slate',
  Sent: 'blue',
  Accepted: 'green',
  Declined: 'red',
};

function quoteSubtotal(q: Quote): number {
  return q.items.reduce((sum, item) => sum + item.qty * item.price, 0);
}

function quoteNetTotal(q: Quote): number {
  const sub = quoteSubtotal(q);
  return sub * (1 - (q.discount || 0) / 100);
}

export function QuotesPage() {
  const {
    quotes,
    deals,
    contacts,
    user,
    params,
    openModal,
    openDeal,
    saveQuote,
    setQuoteStatus,
    removeQuote,
  } = useCrm();
  const { formatMoney, formatCompactMoney } = useSkeuoTheme();

  const [statusFilter, setStatusFilter] = useState<QuoteStatusFilter>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    () => params.quoteId || quotes[0]?.id || '',
  );

  useEffect(() => {
    if (params.quoteId && quotes.some((q) => q.id === params.quoteId)) {
      setSelectedId(params.quoteId);
    }
  }, [params.quoteId, quotes]);

  const kpis = useMemo(() => {
    const openQuotes = quotes.filter(
      (q) => q.status === 'Draft' || q.status === 'Sent',
    );
    const openValue = openQuotes.reduce((sum, q) => sum + quoteNetTotal(q), 0);

    const acceptedRecent = quotes.filter(
      (q) => q.status === 'Accepted' && diffDaysFromToday(q.issued) >= -30,
    );
    const acceptedRecentValue = acceptedRecent.reduce(
      (sum, q) => sum + quoteNetTotal(q),
      0,
    );

    const decided = quotes.filter(
      (q) => q.status === 'Accepted' || q.status === 'Declined',
    );
    const acceptedCount = quotes.filter((q) => q.status === 'Accepted').length;
    const acceptanceRate =
      decided.length > 0 ? Math.round((acceptedCount / decided.length) * 100) : 0;

    const avgDiscount =
      quotes.length > 0
        ? Math.round(
            (quotes.reduce((sum, q) => sum + (q.discount || 0), 0) /
              quotes.length) *
              10,
          ) / 10
        : 0;

    return {
      openValue,
      openCount: openQuotes.length,
      acceptedRecentValue,
      acceptedCount,
      acceptanceRate,
      avgDiscount,
    };
  }, [quotes]);

  const filteredQuotes = useMemo(() => {
    const qLower = search.trim().toLowerCase();
    return quotes.filter((qt) => {
      if (statusFilter !== 'All' && qt.status !== statusFilter) return false;
      if (!qLower) return true;
      const dealName = deals.find((d) => d.id === qt.deal)?.name ?? '';
      const hay = `${qt.number} ${qt.company} ${dealName} ${qt.status}`.toLowerCase();
      return hay.includes(qLower);
    });
  }, [quotes, statusFilter, search, deals]);

  const activeQuote = useMemo(() => {
    return (
      filteredQuotes.find((q) => q.id === selectedId) ??
      filteredQuotes[0] ??
      null
    );
  }, [filteredQuotes, selectedId]);

  const activeDeal = activeQuote?.deal
    ? deals.find((d) => d.id === activeQuote.deal) ?? null
    : null;
  const activeContact = activeQuote?.contact
    ? contacts.find((c) => c.id === activeQuote.contact) ?? null
    : null;

  const subtotal = activeQuote ? quoteSubtotal(activeQuote) : 0;
  const discountAmt = activeQuote
    ? subtotal * ((activeQuote.discount || 0) / 100)
    : 0;
  const netTotal = subtotal - discountAmt;

  const handleDuplicate = (quote: Quote) => {
    const duplicated = saveQuote({
      deal: quote.deal,
      company: quote.company,
      contact: quote.contact,
      status: 'Draft',
      issued: quote.issued,
      expires: quote.expires,
      discount: quote.discount,
      items: quote.items.map((it) => ({ ...it })),
    });
    setSelectedId(duplicated.id);
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined' && typeof window.print === 'function') {
      window.print();
    }
  };

  const renderStamp = (quote: Quote) => {
    const stampKey = `${quote.id}-${quote.status}`;
    switch (quote.status) {
      case 'Draft':
        return (
          <RubberStamp
            key={stampKey}
            variant="draft"
            label="DRAFT"
            sublabel={quote.number}
          />
        );
      case 'Sent':
        return (
          <RubberStamp
            key={stampKey}
            variant="postmark"
            label="DISPATCHED"
            sublabel={formatDateShort(quote.issued)}
            code={quote.number}
          />
        );
      case 'Accepted':
        return (
          <RubberStamp
            key={stampKey}
            variant="approved"
            label="ACCEPTED"
            sublabel={formatDateShort(quote.issued)}
            code="COUNTERSIGNS"
          />
        );
      case 'Declined':
        return (
          <RubberStamp
            key={stampKey}
            variant="declined"
            label="DECLINED"
            sublabel={formatDateShort(quote.issued)}
          />
        );
    }
  };

  return (
    <div>
      <PageHeader
        title="Letterhead Quotations"
        inkFromWordIndex={1}
        subtitle={`${quotes.length} proposals filed · Accepting a quote automatically marks its linked deal Closed won`}
        actions={
          <TactileButton variant="solid" onClick={() => openModal('quote')}>
            <Plus size={15} />
            New quote
          </TactileButton>
        }
      />

      <div className="crm-kpi-grid">
        <KpiCard
          icon={<FileSpreadsheet size={14} />}
          label="Open quote value"
          value={kpis.openValue}
          format={formatCompactMoney}
          note={`${kpis.openCount} draft or sent`}
          delayMs={0}
        />
        <KpiCard
          icon={<CheckCircle2 size={14} />}
          label="Accepted · 30 days"
          value={kpis.acceptedRecentValue}
          format={formatCompactMoney}
          note={`${kpis.acceptedCount} total accepted`}
          delayMs={50}
        />
        <KpiCard
          icon={<Send size={14} />}
          label="Acceptance rate"
          value={kpis.acceptanceRate}
          format={(n) => `${Math.round(n)}%`}
          note="Across decided quotes"
          delayMs={100}
        />
        <KpiCard
          icon={<Percent size={14} />}
          label="Average discount"
          value={kpis.avgDiscount}
          format={(n) => `${n.toFixed(1)}%`}
          note="Across all filed quotes"
          delayMs={150}
        />
      </div>

      <div className="crm-toolbar-row">
        <div className="crm-toolbar-group">
          <SegmentedControl<QuoteStatusFilter>
            label="Quote status filter"
            value={statusFilter}
            onChange={setStatusFilter}
            items={[
              { key: 'All', label: 'All', count: quotes.length },
              {
                key: 'Draft',
                label: 'Draft',
                count: quotes.filter((q) => q.status === 'Draft').length,
              },
              {
                key: 'Sent',
                label: 'Sent',
                count: quotes.filter((q) => q.status === 'Sent').length,
              },
              {
                key: 'Accepted',
                label: 'Accepted',
                count: quotes.filter((q) => q.status === 'Accepted').length,
              },
              {
                key: 'Declined',
                label: 'Declined',
                count: quotes.filter((q) => q.status === 'Declined').length,
              },
            ]}
          />
        </div>

        <div className="crm-toolbar-group" style={{ minWidth: 250 }}>
          <SearchWell
            value={search}
            onChange={setSearch}
            placeholder="Search quote #, company, deal..."
          />
        </div>
      </div>

      <div className="qt-layout">
        {/* Left Filing Tray */}
        <aside className="qt-tray" aria-label="Quotes filing tray">
          {filteredQuotes.length === 0 ? (
            <EmptyState
              icon={<FileSpreadsheet size={19} />}
              title="Empty tray"
              body="No quotations match your search or status filter."
            />
          ) : (
            filteredQuotes.map((qt) => {
              const isActive = activeQuote?.id === qt.id;
              return (
                <button
                  key={qt.id}
                  type="button"
                  className={['qt-tray-item', isActive ? 'is-active' : '']
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setSelectedId(qt.id)}
                >
                  <div className="qt-tray-item__top">
                    <span className="qt-tray-item__num">{qt.number}</span>
                    <StatusTag tone={QUOTE_STATUS_TONE[qt.status]}>
                      {qt.status}
                    </StatusTag>
                  </div>
                  <div className="qt-tray-item__co">{qt.company}</div>
                  <div className="qt-tray-item__foot">
                    <span>Issued {formatDateShort(qt.issued)}</span>
                    <strong className="sk-mono" style={{ color: 'var(--ink)' }}>
                      {formatCompactMoney(quoteNetTotal(qt))}
                    </strong>
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right Stage: Brushed-Aluminum Action Bar + Walnut Clipboard */}
        <section className="qt-stage">
          {!activeQuote ? (
            <div className="sk-card">
              <EmptyState
                icon={<FileSpreadsheet size={22} />}
                title="No quotation selected"
                body="Select a quote from the filing tray or draft a new letterhead quotation."
                action={
                  <TactileButton variant="solid" onClick={() => openModal('quote')}>
                    <Plus size={14} /> Draft quote
                  </TactileButton>
                }
              />
            </div>
          ) : (
            <>
              <div className="qt-action-bar">
                <div className="qt-action-bar__group">
                  {activeQuote.status === 'Draft' && (
                    <TactileButton
                      size="sm"
                      variant="solid"
                      onClick={() => setQuoteStatus(activeQuote.id, 'Sent')}
                    >
                      <Send size={13} /> Send
                    </TactileButton>
                  )}
                  {(activeQuote.status === 'Draft' ||
                    activeQuote.status === 'Sent') && (
                    <>
                      <TactileButton
                        size="sm"
                        variant="brass"
                        onClick={() => setQuoteStatus(activeQuote.id, 'Accepted')}
                      >
                        <CheckCircle2 size={13} /> Accepted
                      </TactileButton>
                      <TactileButton
                        size="sm"
                        variant="danger"
                        onClick={() => setQuoteStatus(activeQuote.id, 'Declined')}
                      >
                        <XCircle size={13} /> Declined
                      </TactileButton>
                    </>
                  )}
                  {(activeQuote.status === 'Accepted' ||
                    activeQuote.status === 'Declined') && (
                    <TactileButton
                      size="sm"
                      onClick={() => setQuoteStatus(activeQuote.id, 'Draft')}
                    >
                      <RotateCcw size={13} /> Reopen
                    </TactileButton>
                  )}
                </div>

                <div className="qt-action-bar__group">
                  <TactileButton
                    size="sm"
                    onClick={() => openModal('quote', { quote: activeQuote })}
                  >
                    <Edit3 size={13} /> Edit
                  </TactileButton>
                  <TactileButton
                    size="sm"
                    onClick={() => handleDuplicate(activeQuote)}
                  >
                    <Copy size={13} /> Duplicate
                  </TactileButton>
                  <TactileButton size="sm" onClick={handlePrint}>
                    <Printer size={13} /> Print
                  </TactileButton>
                  {activeDeal && (
                    <TactileButton
                      size="sm"
                      onClick={() => openDeal(activeDeal.id)}
                    >
                      <Briefcase size={13} /> Open deal
                    </TactileButton>
                  )}
                  <TactileButton
                    size="sm"
                    variant="ghost"
                    onClick={() => removeQuote(activeQuote.id)}
                  >
                    <Trash2 size={13} /> Delete
                  </TactileButton>
                </div>
              </div>

              <div className="qt-paper-stack">
                <div className="qt-clip" aria-hidden="true">
                  <span className="qt-clip__screw" />
                  <span className="qt-clip__bridge">FOLIO · CLIP</span>
                  <span className="qt-clip__screw" />
                </div>

                <div className="qt-doc">
                  <LetterheadSheet
                    brandName="FOLIO ENTERPRISE"
                    brandSub="COMMERCIAL QUOTATION & ORDER SCHEDULE"
                    addressLines={[
                      '548 Market Street, Suite 41200 · San Francisco, CA',
                      `${user.name} · ${user.email}`,
                    ]}
                    badge={renderStamp(activeQuote)}
                  >
                    <div className="qt-doc-meta">
                      <div className="qt-doc-box">
                        <div className="qt-doc-box__lbl">Prepared For</div>
                        <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                          {activeQuote.company}
                        </div>
                        <div style={{ fontSize: 12.5, color: 'var(--ink-2)', marginTop: 2 }}>
                          {activeContact
                            ? `Attn: ${activeContact.name} · ${activeContact.title}`
                            : 'Attn: Procurement & Finance'}
                        </div>
                        {activeDeal && (
                          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 3 }}>
                            Opportunity: {activeDeal.name}
                          </div>
                        )}
                      </div>

                      <div className="qt-doc-box">
                        <div className="qt-doc-box__lbl">Schedule Details</div>
                        <div className="sk-mono" style={{ fontSize: 12.5 }}>
                          <div>
                            <strong>Number:</strong> {activeQuote.number}
                          </div>
                          <div>
                            <strong>Issued:</strong> {formatDateShort(activeQuote.issued, { includeYear: true })}
                          </div>
                          <div>
                            <strong>Valid Until:</strong> {formatDateShort(activeQuote.expires, { includeYear: true })}
                          </div>
                        </div>
                      </div>
                    </div>

                    <table className="qt-doc-table">
                      <thead>
                        <tr>
                          <th>Item &amp; Scope Description</th>
                          <th className="is-right">Qty</th>
                          <th className="is-right">Unit Price</th>
                          <th className="is-right">Line Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeQuote.items.map((item, idx) => (
                          <tr key={idx}>
                            <td>{item.desc}</td>
                            <td className="is-right sk-mono">{item.qty}</td>
                            <td className="is-right sk-mono">
                              {formatMoney(item.price)}
                            </td>
                            <td className="is-right sk-mono">
                              <strong>{formatMoney(item.qty * item.price)}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <div className="qt-doc-totals">
                      <div className="qt-doc-totals__row">
                        <span>Subtotal</span>
                        <span className="sk-mono">{formatMoney(subtotal)}</span>
                      </div>
                      {activeQuote.discount > 0 && (
                        <div className="qt-doc-totals__row">
                          <span>Discount ({activeQuote.discount}%)</span>
                          <span className="sk-mono">
                            -{formatMoney(discountAmt)}
                          </span>
                        </div>
                      )}
                      <div className="qt-doc-totals__row qt-doc-totals__grand">
                        <span>Total Contract Value</span>
                        <span className="sk-mono">{formatMoney(netTotal)}</span>
                      </div>
                    </div>

                    <div className="qt-signatures">
                      <div>
                        <div className="qt-sig-line">{user.name}</div>
                        <div className="qt-sig-cap">
                          Authorized Signatory · Folio Enterprise
                        </div>
                      </div>
                      <div>
                        <div className="qt-sig-line">
                          {activeQuote.status === 'Accepted'
                            ? activeContact?.name ?? activeQuote.company
                            : ''}
                        </div>
                        <div className="qt-sig-cap">
                          Client Acceptance · {activeQuote.company}
                        </div>
                      </div>
                    </div>
                  </LetterheadSheet>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
