import Plotly from "plotly.js-dist-min";
import createPlotlyComponent from "react-plotly.js/factory";

const Plot = createPlotlyComponent(Plotly);

const parseDateUTC = (str) => new Date(`${str}T00:00:00Z`);
const formatDateUTC = (date) => date.toISOString().slice(0, 10);

const BASE_PURPLE = "#8B3BFF";
const ACCENT_PURPLE = "#D291FF";

const hexToRgb = (hex) => {
    const n = parseInt(hex.replace("#", ""), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
};

const lerpColor = (c1, c2, t) => {
    const p1 = hexToRgb(c1);
    const p2 = hexToRgb(c2);
    const r = Math.round(p1.r + (p2.r - p1.r) * t);
    const g = Math.round(p1.g + (p2.g - p1.g) * t);
    const b = Math.round(p1.b + (p2.b - p1.b) * t);
    return `rgb(${r}, ${g}, ${b})`;
};

const slugifyGameName = (name) => {
    if (!name) return "";
    return name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
};

const buildSevenDayTrend = (history) => {
    if (!history || history.length === 0) return [];

    const sorted = [...history].sort(
        (a, b) => parseDateUTC(a.date) - parseDateUTC(b.date)
    );
    const byDate = new Map(sorted.map((d) => [d.date, d.score]));
    const oldestScore = sorted[0].score;
    const lastDate = parseDateUTC(sorted[sorted.length - 1].date);

    const result = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(lastDate);
        d.setUTCDate(d.getUTCDate() - i);
        const dateStr = formatDateUTC(d);
        const score = byDate.has(dateStr) ? byDate.get(dateStr) : oldestScore;
        result.push({ date: dateStr, score });
    }
    return result;
};

export default function Detail({ game, onBack }) {
    if (!game) return null;

    const scoreColor = (score) => {
        if (score >= 90) return "#00e676"; // electric green
        if (score >= 80) return "#39ff14"; // neon green
        if (score >= 70) return "#b8ff00"; // vivid lime
        if (score >= 60) return "#ffe600"; // bright yellow
        if (score >= 50) return "#ffab00"; // vivid amber
        if (score >= 40) return "#ff6d00"; // punchy orange
        if (score >= 30) return "#ff3d00"; // intense orange-red
        if (score >= 20) return "#ff1744"; // vivid red
        if (score >= 10) return "#d50000"; // deep red
        return "#9e2a2b"; // muted red
    };

    const getDescription = (g) => {
        const viewers = g.total_viewers?.toLocaleString() || "—";
        const streamers = g.streamer_count?.toLocaleString() || "—";
        if (g.score >= 90) {
            return `${g.name} earns a StreamNiche score of ${g.score}, indicating an excellent streaming opportunity with very low competition. With ${viewers} viewers and ${streamers} active streamers, it's an ideal pick for new streamers looking to stand out.`;
        } else if (g.score >= 70) {
            return `${g.name} earns a StreamNiche score of ${g.score}, indicating strong streaming interest with relatively low competition. With ${viewers} viewers and ${streamers} active streamers, it shows good potential for new streamers.`;
        } else if (g.score >= 50) {
            return `${g.name} earns a StreamNiche score of ${g.score}, indicating solid but competitive streaming interest. With ${viewers} viewers and ${streamers} active streamers, it shows engagement across the streaming ecosystem.`;
        } else if (g.score >= 30) {
            return `${g.name} earns a StreamNiche score of ${g.score}, indicating weaker streaming interest and noticeable competition. With ${viewers} viewers and ${streamers} active streamers, new streamers may find it harder to stand out here.`;
        } else {
            return `${g.name} earns a StreamNiche score of ${g.score}, indicating high competition relative to viewership. With ${viewers} viewers and ${streamers} active streamers, it may be harder for new streamers to gain visibility.`;
        }
    };

    const trendData = buildSevenDayTrend(game.score_history || []);

    const renderTrendChart = () => {
        if (!trendData || trendData.length === 0) {
            return <div className="trend-empty">No trend data yet</div>;
        }

        const dates = trendData.map((d) => d.date);
        const scores = trendData.map((d) => d.score);
        const minScore = Math.min(...scores);
        const maxScore = Math.max(...scores);
        const range = maxScore - minScore || 1;

        // Area fill beneath the line, brightest just under the line and
        // fading to fully transparent toward the bottom of the chart.
        const areaTrace = {
            x: dates,
            y: scores,
            type: "scatter",
            mode: "none",
            fill: "tozeroy",
            fillcolor: "rgba(139, 59, 255, 0.16)",
            fillgradient: {
                type: "vertical",
                colorscale: [
                    [0, "rgba(180, 110, 255, 0.32)"],
                    [1, "rgba(139, 59, 255, 0)"],
                ],
            },
            hoverinfo: "skip",
            showlegend: false,
        };

        // Line is drawn as individual segments so its color can shift
        // from a rich base purple toward a brighter accent near the peak.
        const segmentTraces = [];
        for (let i = 0; i < trendData.length - 1; i++) {
            const avg = (scores[i] + scores[i + 1]) / 2;
            const t = (avg - minScore) / range;
            const color = lerpColor(BASE_PURPLE, ACCENT_PURPLE, t);
            segmentTraces.push({
                x: [dates[i], dates[i + 1]],
                y: [scores[i], scores[i + 1]],
                type: "scatter",
                mode: "lines",
                line: { color, width: 3, shape: "spline", smoothing: 0.6 },
                hoverinfo: "skip",
                showlegend: false,
            });
        }

        // Soft glow behind every data point.
        const glowTrace = {
            x: dates,
            y: scores,
            type: "scatter",
            mode: "markers",
            marker: { color: "rgba(139, 59, 255, 0.22)", size: 18, line: { width: 0 } },
            hoverinfo: "skip",
            showlegend: false,
        };

        // Standard markers for every point except the final/peak one.
        const markerTrace = {
            x: dates.slice(0, -1),
            y: scores.slice(0, -1),
            type: "scatter",
            mode: "markers",
            marker: {
                color: BASE_PURPLE,
                size: 8,
                line: { color: "rgba(255, 255, 255, 0.5)", width: 1 },
            },
            hoverinfo: "skip",
            showlegend: false,
        };

        // Outer glow ring for the current/peak score.
        const peakGlowTrace = {
            x: [dates[dates.length - 1]],
            y: [scores[scores.length - 1]],
            type: "scatter",
            mode: "markers",
            marker: { color: "rgba(210, 145, 255, 0.35)", size: 34, line: { width: 0 } },
            hoverinfo: "skip",
            showlegend: false,
        };

        // The peak marker itself: larger, brighter, with a crisp ring.
        const peakTrace = {
            x: [dates[dates.length - 1]],
            y: [scores[scores.length - 1]],
            type: "scatter",
            mode: "markers",
            marker: {
                color: ACCENT_PURPLE,
                size: 12,
                line: { color: "rgba(255, 255, 255, 0.85)", width: 2 },
            },
            hoverinfo: "skip",
            showlegend: false,
        };

        return (
            <Plot
                data={[areaTrace, ...segmentTraces, glowTrace, markerTrace, peakGlowTrace, peakTrace]}
                layout={{
                    autosize: true,
                    margin: { l: 48, r: 20, t: 20, b: 52 },
                    paper_bgcolor: "rgba(0,0,0,0)",
                    plot_bgcolor: "rgba(0,0,0,0)",
                    font: { color: "#ffffff", size: 13 },
                    dragmode: false,
                    hovermode: false,
                    showlegend: false,
                    xaxis: {
                        showgrid: false,
                        zeroline: false,
                        showline: false,
                        tickfont: { color: "#888", size: 11 },
                        tickformat: "%b %-d",
                        type: "date",
                        fixedrange: true,
                    },
                    yaxis: {
                        showgrid: true,
                        gridcolor: "rgba(255, 255, 255, 0.08)",
                        griddash: "dash",
                        gridwidth: 1,
                        zeroline: false,
                        showline: false,
                        tickfont: { color: "#888", size: 11 },
                        range: [0, 105],
                        dtick: 20,
                        fixedrange: true,
                    },
                }}
                config={{
                    displayModeBar: false,
                    responsive: true,
                    staticPlot: true,
                    scrollZoom: false,
                    doubleClick: false,
                    showTips: false,
                }}
                style={{ width: "100%", height: "100%" }}
                useResizeHandler
            />
        );
    };

    return (
        <div className="detail-page">
            <img src="/streamniche-logo.png" alt="StreamNiche" className="detail-logo" />
            <div className="detail-header">
                <button className="back" onClick={onBack} aria-label="Back to list">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="15 18 9 12 15 6" />
                    </svg>
                </button>
                <a
                    className="detail-title-link"
                    href={`https://www.twitch.tv/directory/category/${slugifyGameName(game.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                >
                    <h1 className="detail-title">{game.name}</h1>
                </a>
            </div>
            <div className="detail-main">
                {game.box_art_url ? (
                    <img src={game.box_art_url} alt={`${game.name} box art`} className="detail-box-art" />
                ) : (
                    <div className="detail-box-art detail-box-art-placeholder" aria-hidden="true" />
                )}
                <div className="detail-main-info">
                    <div className="detail-score" style={{ color: scoreColor(game.score) }}>
                        {game.score}
                    </div>
                    <div className="detail-stats">
                        <div>
                            <div className="stat-num">{game.total_viewers?.toLocaleString() || "—"}</div>
                            <div className="stat-label">Viewers</div>
                        </div>
                        <div>
                            <div className="stat-num">{game.streamer_count?.toLocaleString() || "—"}</div>
                            <div className="stat-label">
                                Streamers
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <p className="detail-desc">{getDescription(game)}</p>
            <div className="trend">
                <div className="trend-label">Score Trend (Last 7 Days)</div>
                <div className="trend-chart">
                    {renderTrendChart()}
                </div>
            </div>
        </div>
    );
}