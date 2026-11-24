"use client";

// The "Add a keyname" hub (the web counterpart of the app's RegisterHub). Opened
// from the dashboard "+". Routes to Shop or Redeem.
export default function AddHandleSheet({
  onClaimFree,
  onShop,
  onRedeem,
  onBack,
}: {
  onClaimFree: () => void;
  onShop: () => void;
  onRedeem: () => void;
  onBack: () => void;
}) {
  const rows: { title: string; sub: string; icon: React.ReactNode; go: () => void }[] = [
    {
      title: "Get a free keyname",
      sub: "Free with a verified X, Hacker News or Stacker News account",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 18.8 6.1 21l1.1-6.5L2.5 9.8l6.5-.9z" />
        </svg>
      ),
      go: onClaimFree,
    },
    {
      title: "Shop for a keyname",
      sub: "Browse and buy",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9h18l-1 11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
          <path d="M3 9l2-5h14l2 5" />
          <path d="M9 13a3 3 0 0 0 6 0" />
        </svg>
      ),
      go: onShop,
    },
    {
      title: "I have a code",
      sub: "Bind a purchased keyname to this keystore",
      icon: (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" />
          <path d="M13 6v2M13 11v2M13 16v2" strokeDasharray="0.1 3.2" />
        </svg>
      ),
      go: onRedeem,
    },
  ];

  return (
    <>
      <header className="mg-head">
        <button className="mg-link-btn" onClick={onBack}>
          ‹ Keynames
        </button>
        <div className="mg-row-handle" style={{ fontSize: 16 }}>
          Add a keyname
        </div>
      </header>

      <div className="mg-list">
        {rows.map((r, i) => (
          <button key={r.title} className="mg-row" type="button" onClick={r.go} style={i > 0 ? undefined : undefined}>
            <span className="mg-hub-icon">{r.icon}</span>
            <div className="mg-row-main">
              <div className="mg-row-handle">{r.title}</div>
              <div className="mg-row-sub">{r.sub}</div>
            </div>
            <svg className="mg-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        ))}
      </div>

      <p className="mg-note">
        You pay on atbitcoin with card, Lightning or on-chain Bitcoin. The handle
        is bound to a key in this keystore automatically once payment settles.
      </p>
    </>
  );
}
