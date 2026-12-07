/* ============================================
   PREMIUM COMPARISON TABLE
   ============================================ */
window.getPremiumComparisonHTML = function () {
  return `
    <div style="margin-top: 50px; margin-bottom: 20px; text-align: center;">
        <span style="font-size: 0.72rem; font-weight: 800; letter-spacing: 0.16em; text-transform: uppercase; color: var(--purple);">Why UPSC Study Tracker</span>
        <h3 style="font-size: 1.6rem; font-weight: 900; color: var(--text); margin-top: 8px; margin-bottom: 8px;">How We Compare</h3>
        <p style="color: var(--text-2); font-size: 0.95rem;">Built specifically for UPSC CSE & State PCS — no complex templates, no ₹500–₹1000/mo paywalls.</p>
    </div>

    <div style="width: 100%; overflow-x: auto; -webkit-overflow-scrolling: touch; border-radius: 16px; border: 1px solid var(--border); background: var(--card); margin-bottom: 40px; box-shadow: 0 10px 30px rgba(0,0,0,0.2);">
        <table style="width: 100%; min-width: 850px; border-collapse: collapse; text-align: left;">
            <thead>
                <tr style="background: rgba(168, 85, 247, 0.08); border-bottom: 1px solid var(--border);">
                    <th style="padding: 16px 20px; font-size: 0.8rem; font-weight: 800; color: var(--text-2); text-transform: uppercase; letter-spacing: 0.05em; width: 22%;">Feature</th>
                    <th style="padding: 16px 20px; font-size: 0.8rem; font-weight: 900; color: var(--purple); text-transform: uppercase; letter-spacing: 0.05em; width: 20%; background: rgba(168, 85, 247, 0.12);">UPSC Study Tracker</th>
                    <th style="padding: 16px 20px; font-size: 0.8rem; font-weight: 800; color: var(--text-2); text-transform: uppercase; letter-spacing: 0.05em; width: 19%;">Notion</th>
                    <th style="padding: 16px 20px; font-size: 0.8rem; font-weight: 800; color: var(--text-2); text-transform: uppercase; letter-spacing: 0.05em; width: 19%;">Google Sheets</th>
                    <th style="padding: 16px 20px; font-size: 0.8rem; font-weight: 800; color: var(--text-2); text-transform: uppercase; letter-spacing: 0.05em; width: 20%;">Other Planner Apps</th>
                </tr>
            </thead>
            <tbody>
                <!-- Row 1 -->
                <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">Setup Time</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> 60 Seconds (Zero Setup)</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> 2-3 Days (Templates)</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Manual Formatting</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--amber); font-weight: 900; margin-right: 6px;">~</span> 15-30 Mins</td>
                </tr>
                <!-- Row 2 -->
                <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">Study With Partner (Optional & Year)</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Built-in Matching</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Not Available</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Not Available</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Not Available</td>
                </tr>
                <!-- Row 3 -->
                <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">4-Mode Timer + Floating PiP</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Stopwatch, Pomodoro, Goal</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> External Timer Needed</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Not Available</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--amber); font-weight: 900; margin-right: 6px;">~</span> Basic Timer Only</td>
                </tr>
                <!-- Row 4 -->
                <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">Pre-Integrated UPSC Syllabus</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Prelims, CSAT & Mains GS</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--amber); font-weight: 900; margin-right: 6px;">~</span> Paid / Manual Copy</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Manual Entry</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Included</td>
                </tr>
                <!-- Row 5 -->
                <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">GoalMax Spaced-Repetition</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Automated Rev 1, 2, 3+</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Complex Formulas</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Manual Tracking</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> Manual Reminders</td>
                </tr>
                <!-- Row 6 -->
                <tr style="border-bottom: 1px solid var(--border); transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">Deep Work & PYQ Analytics</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Rolling Avg & Accuracy</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> No Native Charts</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--amber); font-weight: 900; margin-right: 6px;">~</span> Manual Formulas</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--amber); font-weight: 900; margin-right: 6px;">~</span> Basic Summary</td>
                </tr>
                <!-- Row 7 -->
                <tr style="transition: background 0.2s;" onmouseover="this.style.background='rgba(255,255,255,0.02)'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 16px 20px; font-size: 0.88rem; font-weight: 700; color: var(--text);">Pricing</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: #e2d9f3; background: rgba(168, 85, 247, 0.05); font-weight: 700;"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Free Core (₹99/mo Pro)</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--amber); font-weight: 900; margin-right: 6px;">~</span> Free / Paid</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--green); font-weight: 900; margin-right: 6px;">✓</span> Free</td>
                    <td style="padding: 16px 20px; font-size: 0.88rem; color: var(--text-2);"><span style="color: var(--red); font-weight: 900; margin-right: 6px;">✕</span> ₹500–₹1000/mo</td>
                </tr>
            </tbody>
        </table>
    </div>
  `;
};
