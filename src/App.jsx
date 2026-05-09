import React, { useState, useRef, useEffect } from "react";

/* ── 1. 定数・初期データ ─────────────────────────────────────────── */
const CALENDARS = [
  { id: "4582D8D9-39D5-406A-A772-FE941684B9B8", name: "いつも", color: "#00b4d8" },
  { id: "C91C2BD4-4C44-47F7-89E5-F98A7BC38E88", name: "予定日", color: "#a78bfa" },
];

const INITIAL_DATA = {
  name: "京都・大阪 旅行 2026",
  members: ["あなた", "田中さん", "鈴木さん"],
  schedule: [
    { 
      id: 1, date: "2026-05-15", 
      events: [
        { id: 101, time: "10:00", title: "金閣寺", location: "金閣寺", done: false, weather: "☀️", lat: 35.0394, lng: 135.7292 },
        { id: 102, time: "13:00", title: "嵐山・竹林", location: "嵐山 渡月橋", done: false, weather: "☁️", lat: 35.0158, lng: 135.6740 }
      ] 
    }
  ],
  photos: [],
  packing: [
    { id: 1, text: "パスポート・身分証", checks: { "あなた": true, "田中さん": false, "鈴木さん": false } },
    { id: 2, text: "充電器", checks: { "あなた": false, "田中さん": true, "鈴木さん": false } }
  ],
  expenses: [
    { id: 1, title: "レンタカー代", amount: 12000, payer: "田中さん" }
  ],
  polls: [
    { id: 1, question: "2日目の夜ごはんは？", options: ["焼肉", "お好み焼き"], votes: { "あなた": 0, "田中さん": 1 } }
  ]
};

/* ── 2. ヘルパー関数 (カレンダー/ナビ) ─────────────────────────── */
const exportToIcs = (event, date) => {
  const formatDate = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(/:/g, '') + '00';
  const endT = (t) => {
    const [h, m] = t.split(":").map(Number);
    return `${String(h + 1).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  };
  
  const icsData = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    `DTSTART;TZID=Asia/Tokyo:${formatDate(date, event.time)}`,
    `DTEND;TZID=Asia/Tokyo:${formatDate(date, endT(event.time))}`,
    `SUMMARY:${event.title}`,
    `LOCATION:${event.location}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([icsData], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${event.title}.ics`;
  link.click();
};

const openNav = (loc) => {
  window.open(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(loc)}`, "_blank");
};

/* ── 3. アイコン ────────────────────────────────────────────── */
const Ic = ({ d, w = 18, sw = 2 }) => (
  <svg width={w} height={w} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
    {Array.isArray(d) ? d.map((p, i) => <path key={i} d={p} />) : <path d={d} />}
  </svg>
);
const IcMap = () => <Ic d={["M1 6v16l7-4 8 4 7-4V2l-7 4-8-4-7 4z", "M8 2v16", "M16 6v16"]} />;
const IcPlus = () => <Ic d={["M12 5v14", "M5 12h14"]} />;
const IcCalendar = () => <Ic d={["M19 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2z", "M16 2v4", "M8 2v4", "M3 10h18"]} />;

/* ── 4. 各タブのコンポーネント ─────────────────────────────────── */

// 精算タブ
function ExpenseTab({ expenses, setExpenses, members }) {
  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const perPerson = total / members.length;
  const settlement = members.map(m => {
    const paid = expenses.filter(e => e.payer === m).reduce((s, e) => s + e.amount, 0);
    return { name: m, diff: paid - perPerson };
  });

  return (
    <div style={{ padding: "0 16px" }}>
      <div style={{ background: "#16162a", padding: "20px", borderRadius: "16px", marginBottom: "20px" }}>
        <div style={{ fontSize: "12px", color: "#7c7ca8" }}>合計金額: ¥{total.toLocaleString()}</div>
        <div style={{ fontSize: "20px", fontWeight: "800", color: "#00b4d8" }}>1人あたり: ¥{Math.round(perPerson).toLocaleString()}</div>
        <div style={{ marginTop: "15px", borderTop: "1px solid #2a2a4a", paddingTop: "10px" }}>
          {settlement.map(s => (
            <div key={s.name} style={{ display: "flex", justifyContent: "space-between", margin: "4px 0" }}>
              <span>{s.name}</span>
              <span style={{ color: s.diff >= 0 ? "#34d399" : "#f87171" }}>
                {s.diff >= 0 ? `+¥${Math.round(s.diff).toLocaleString()}` : `-¥${Math.abs(Math.round(s.diff)).toLocaleString()}`}
              </span>
            </div>
          ))}
        </div>
      </div>
      {expenses.map(e => (
        <div key={e.id} style={{ display: "flex", justifyContent: "space-between", padding: "12px", borderBottom: "1px solid #2a2a4a" }}>
          <span>{e.title} ({e.payer})</span>
          <span>¥{e.amount.toLocaleString()}</span>
        </div>
      ))}
    </div>
  );
}

// 足取りマップタブ
function FootstepMap({ schedule }) {
  const points = schedule[0].events;
  return (
    <div style={{ padding: "0 16px", textAlign: "center" }}>
      <div style={{ width: "100%", height: "300px", background: "#1a1a38", borderRadius: "20px", position: "relative", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <svg style={{ position: "absolute", width: "100%", height: "100%" }}>
          <path d="M50,200 Q150,50 300,150" fill="none" stroke="#a78bfa" strokeWidth="3" strokeDasharray="5,5" />
        </svg>
        <div style={{ zIndex: 1 }}>
          <div style={{ fontSize: "40px" }}>🗺️</div>
          <p style={{ fontSize: "12px", color: "#7c7ca8" }}>移動ルート可視化</p>
        </div>
      </div>
      <div style={{ marginTop: "20px", textAlign: "left" }}>
        {points.map((p, i) => (
          <div key={p.id} style={{ fontSize: "13px", marginBottom: "8px", display: "flex", gap: "10px" }}>
            <span style={{ color: "#00b4d8" }}>●</span> {p.title}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── 5. メインアプリ ────────────────────────────────────────── */
export default function App() {
  const [tab, setTab] = useState(0);
  const [trip] = useState({ name: INITIAL_DATA.name, members: INITIAL_DATA.members });
  const [schedule, setSchedule] = useState(INITIAL_DATA.schedule);
  const [expenses, setExpenses] = useState(INITIAL_DATA.expenses);
  const [currentUser, setCurrentUser] = useState("あなた");

  const TABS = ["日程", "マップ", "精算", "持ち物"];

  return (
    <div style={{ minHeight: "100vh", background: "#0d0d20", color: "#fff", fontFamily: "'Noto Sans JP', sans-serif" }}>
      {/* メンバー切り替え（自動共有シミュレーション） */}
      <div style={{ padding: "40px 20px 10px", background: "#13132a" }}>
        <h1 style={{ fontSize: "18px", margin: "0 0 10px" }}>{trip.name}</h1>
        <div style={{ display: "flex", gap: "8px" }}>
          {trip.members.map(m => (
            <button key={m} onClick={() => setCurrentUser(m)} style={{ padding: "5px 12px", borderRadius: "15px", border: "none", background: currentUser === m ? "#00b4d8" : "#2a2a4a", color: "#fff", fontSize: "11px" }}>
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* タブ */}
      <div style={{ display: "flex", padding: "10px", background: "#16162a", sticky: "top" }}>
        {TABS.map((t, i) => (
          <button key={t} onClick={() => setTab(i)} style={{ flex: 1, padding: "10px", background: tab === i ? "#00b4d8" : "transparent", border: "none", color: "#fff", borderRadius: "8px", fontSize: "12px", fontWeight: "bold" }}>
            {t}
          </button>
        ))}
      </div>

      <div style={{ padding: "20px 0" }}>
        {tab === 0 && (
          <div style={{ padding: "0 16px" }}>
            {schedule.map(day => (
              <div key={day.id}>
                <div style={{ color: "#7c7ca8", fontSize: "12px", marginBottom: "15px" }}>{day.date}</div>
                {day.events.map(ev => (
                  <div key={ev.id} style={{ background: "#16162a", padding: "16px", borderRadius: "16px", marginBottom: "12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <div>
                        <div style={{ fontSize: "11px", color: "#00b4d8" }}>{ev.time} {ev.weather}</div>
                        <div style={{ fontWeight: "bold", fontSize: "16px" }}>{ev.title}</div>
                      </div>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button onClick={() => exportToIcs(ev, day.date)} style={{ background: "#a78bfa22", border: "none", color: "#a78bfa", padding: "8px", borderRadius: "8px" }} title="iPhoneカレンダーに追加">
                          <IcCalendar />
                        </button>
                        <button onClick={() => openNav(ev.location)} style={{ background: "#00b4d822", border: "none", color: "#00b4d8", padding: "8px", borderRadius: "8px" }} title="ナビ開始">
                          <IcMap />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {tab === 1 && <FootstepMap schedule={schedule} />}
        {tab === 2 && <ExpenseTab expenses={expenses} setExpenses={setExpenses} members={trip.members} />}
        
        {tab === 3 && (
          <div style={{ padding: "0 16px" }}>
            {INITIAL_DATA.packing.map(item => (
              <div key={item.id} style={{ background: "#16162a", padding: "15px", borderRadius: "12px", marginBottom: "10px", display: "flex", alignItems: "center", gap: "10px" }}>
                <input type="checkbox" checked={item.checks[currentUser]} readOnly style={{ width: "18px", height: "18px" }} />
                <span style={{ fontSize: "14px", color: item.checks[currentUser] ? "#7c7ca8" : "#fff" }}>{item.text}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* フローティング追加ボタン */}
      <div style={{ position: "fixed", bottom: "20px", right: "20px" }}>
        <button style={{ width: "50px", height: "50px", borderRadius: "25px", background: "#00b4d8", border: "none", color: "#fff", boxShadow: "0 4px 10px rgba(0,0,0,0.3)" }}>
          <IcPlus />
        </button>
      </div>
    </div>
  );
}
