import { useEffect, useMemo, useState } from "react";

type Member = {
  id: "emily" | "jess" | "charlotte";
  name: string;
  color: string;
  avatar: string;
  habit: string;
};
type WeekResp = {
  days: string[];
  byMember: Record<
    string,
    { days: Record<string, boolean>; streak: number }
  >;
};

// 👇 Replace with your own Worker URL
const WORKER = "https://artelassies.cjmerzbacher.workers.dev";
const TOKEN_FROM_URL =
  new URLSearchParams(location.search).get("token") || "";

  const BASE = import.meta.env.BASE_URL || '/';
  const MEMBERS: Member[] = [
    { id: "emily", name: "Emily", color: "var(--emily)", avatar: BASE + "avatars/emily.png", habit: "Draw for 20 min" },
    { id: "jess", name: "Jess", color: "var(--jess)", avatar: BASE + "avatars/jess.png", habit: "Read 10 pages" },
    { id: "charlotte", name: "Charlotte", color: "var(--char)", avatar: BASE + "avatars/charlotte.png", habit: "Practice guitar" },
  ];

function localDone(id: string, date: string) {
  const raw = localStorage.getItem("als_local") || "{}";
  const obj = JSON.parse(raw);
  return !!obj?.[`${id}:${date}`];
}
function setLocalDone(id: string, date: string) {
  const raw = localStorage.getItem("als_local") || "{}";
  const obj = JSON.parse(raw);
  obj[`${id}:${date}`] = true;
  localStorage.setItem("als_local", JSON.stringify(obj));
}

function useWeek() {
  const [data, setData] = useState<WeekResp | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const r = await fetch(`${WORKER}/week`);
      if (!r.ok) throw new Error(await r.text());
      setData(await r.json());
    } catch (e: any) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return { data, loading, error, refresh: load };
}

function DotRow({
  member,
  days,
}: {
  member: Member;
  days: string[];
}) {
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="dotrow" aria-label={`${member.name} last 7 days`}>
      {days.map((d) => (
        <div
          key={d}
          className="dot"
          style={{
            background: localDone(member.id, d)
              ? member.color
              : "transparent",
            borderColor: localDone(member.id, d)
              ? "transparent"
              : undefined,
            boxShadow: localDone(member.id, d)
              ? "0 0 0 2px rgba(0,0,0,.08) inset"
              : undefined,
          }}
          title={d + (d === today ? " (today)" : "")}
        />
      ))}
    </div>
  );
}

export default function App() {
  const { data, loading, error, refresh } = useWeek();
  const daylist = data?.days || [];
  const byMem = data?.byMember || {};
  const today = useMemo(
    () =>
      new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric",
      }),
    []
  );

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Artelassies</h1>
          <div className="small">{today}</div>
        </div>
        <div className="small">
          Invite link includes a token; keep it private.
        </div>
      </header>

      {loading && <p>Loading…</p>}
      {error && <p style={{ color: "crimson" }}>{error}</p>}

      {!loading && (
        <div className="grid">
          {MEMBERS.map((m) => {
            const rec = byMem[m.id] || { days: {}, streak: 0 };
            const merged = daylist.map(
              (d) => rec.days[d] || localDone(m.id, d)
            );
            const todayIso = new Date().toISOString().slice(0, 10);
            const extra =
              localDone(m.id, todayIso) && !rec.days[todayIso] ? 1 : 0;
            const streak = rec.streak + extra;

            return (
              <article className="card" key={m.id}>
                <img
                  src={m.avatar}
                  className="avatar"
                  alt={`${m.name} avatar`}
                />
                <div className="meta">
                  <h2>{m.name}</h2>
                  <div className="habit">{m.habit}</div>
                  <div className="row">
                    <button
                      className="btn"
                      style={{ background: m.color }}
                      onClick={async () => {
                        const date = new Date().toISOString().slice(0, 10);
                        setLocalDone(m.id, date);
                        await fetch(`${WORKER}/checkin`, {
                          method: "POST",
                          headers: {
                            "content-type": "application/json",
                            authorization: `Bearer ${TOKEN_FROM_URL}`,
                          },
                          body: JSON.stringify({
                            member_id: m.id,
                            date,
                          }),
                        }).catch(() => {});
                        refresh();
                      }}
                    >
                      Check in
                    </button>
                    <div className="streak">🔥 {streak}</div>
                    <DotRow member={m} days={daylist} />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <footer className="footer small">
        Colors — Emily <span style={{ color: "var(--emily)" }}>●</span>,
        Jess <span style={{ color: "var(--jess)" }}>●</span>, Charlotte{" "}
        <span style={{ color: "var(--char)" }}>●</span>. Rounded corners,
        tiny shadows, no doodles.
      </footer>
    </div>
  );
}
