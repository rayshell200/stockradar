export function StockRadarLegend() {
  return (
    <aside className="legend-panel" aria-label="Stock radar legend">
      <div>
        <p className="eyebrow">Stock Time Radar</p>
        <h1>MU.TO momentum map</h1>
        <p className="legend-note">
          Position shows time distance from now. Color shows price movement. Ring shows timeframe.
        </p>
      </div>

      <div className="legend-section">
        <h2>Color</h2>
        <div className="legend-row">
          <span className="swatch swatch-green" />
          <span>Green = up</span>
        </div>
        <div className="legend-row">
          <span className="swatch swatch-red" />
          <span>Red = down</span>
        </div>
        <div className="legend-row">
          <span className="swatch swatch-gray" />
          <span>Gray = flat</span>
        </div>
        <p>Dark color = current price broke the bar range in the same direction as the bar.</p>
        <p>Light color = current price broke the bar range but the bar moved the other way.</p>
      </div>

      <div className="legend-section">
        <h2>Numbers</h2>
        <p>Number = recency index. 0 is newest; larger numbers are older.</p>
      </div>

      <div className="legend-section">
        <h2>Rings</h2>
        <ol className="ring-list">
          <li>Outer ring = 1m</li>
          <li>Second ring = 5m</li>
          <li>Third ring = 15m</li>
          <li>Fourth ring = 1h</li>
          <li>Fifth ring = 1d</li>
          <li>Inner ring = 1w</li>
        </ol>
      </div>

      <div className="legend-section">
        <h2>Current Read</h2>
        <p>Large trend was strong, but latest short-term and hourly momentum is weakening.</p>
      </div>
    </aside>
  );
}
