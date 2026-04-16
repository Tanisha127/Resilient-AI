import React, { useState, useRef } from 'react';
import axios from 'axios';
import { Line, Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler } from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

export default function DemandPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState('');
  const fileRef = useRef();

  const predict = async () => {
    setLoading(true);
    try {
      const r = await axios.get('/api/demand/predict');
      setData(r.data);
    } catch (e) {
      alert('Prediction failed: ' + e.message);
    }
    setLoading(false);
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setUploadMsg('');
    const fd = new FormData();
    fd.append('file', file);
    try {
      const r = await axios.post('/api/orders/upload', fd);
      setUploadMsg(`✅ ${r.data.message}`);
    } catch {
      setUploadMsg('❌ Upload failed. Check file format.');
    }
    setUploading(false);
  };

  const dailyChart = data ? {
    labels: data.daily_predictions?.map(d => `${d.day} ${d.date.slice(5)}`) || [],
    datasets: [{
      label: 'Predicted Orders',
      data: data.daily_predictions?.map(d => d.predicted_orders) || [],
      borderColor: '#2563eb',
      backgroundColor: (ctx) => {
        const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 300);
        g.addColorStop(0, 'rgba(37,99,235,0.25)');
        g.addColorStop(1, 'rgba(37,99,235,0)');
        return g;
      },
      fill: true,
      tension: 0.4,
      pointRadius: (ctx) => data.demand_spikes?.some(s => s.date === data.daily_predictions?.[ctx.dataIndex]?.date) ? 6 : 3,
      pointBackgroundColor: (ctx) => data.demand_spikes?.some(s => s.date === data.daily_predictions?.[ctx.dataIndex]?.date) ? '#ef4444' : '#2563eb',
    }]
  } : null;

  const weeklyChart = data ? {
    labels: [
      ...data.weekly_trends?.historical?.map(w => 'W:' + w.week.slice(5)) || [],
      ...data.weekly_trends?.predicted?.map(w => '→' + w.week.slice(5)) || [],
    ],
    datasets: [{
      label: 'Historical',
      data: [...(data.weekly_trends?.historical?.map(w => w.orders) || []), ...new Array(data.weekly_trends?.predicted?.length || 0).fill(null)],
      backgroundColor: 'rgba(37,99,235,0.7)',
      borderRadius: 4,
    },{
      label: 'Predicted',
      data: [...new Array(data.weekly_trends?.historical?.length || 0).fill(null), ...(data.weekly_trends?.predicted?.map(w => w.orders) || [])],
      backgroundColor: 'rgba(124,58,237,0.7)',
      borderRadius: 4,
    }]
  } : null;

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Demand Prediction</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">RandomForest ML model — 30-day forecast</p>
        </div>
      </div>

      {/* Upload + Predict Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-5">
          <h3 className="section-title mb-1">Upload Order Data</h3>
          <p className="section-subtitle text-xs mb-4">Upload a CSV file with columns: date, orders, product, region, warehouse</p>
          <div
            onClick={() => fileRef.current.click()}
            className="border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-6 text-center cursor-pointer hover:border-primary-400 transition-colors"
          >
            <span className="text-3xl block mb-2">📁</span>
            <p className="text-sm text-slate-600 dark:text-slate-400">Click to upload CSV</p>
            <p className="text-xs text-slate-400 mt-1">Max 10MB • CSV only</p>
          </div>
          <input ref={fileRef} type="file" accept=".csv" onChange={handleUpload} className="hidden" />
          {uploading && <p className="text-xs text-primary-600 mt-2">⏳ Uploading...</p>}
          {uploadMsg && <p className="text-xs mt-2">{uploadMsg}</p>}
        </div>

        <div className="card p-5 flex flex-col justify-between">
          <div>
            <h3 className="section-title mb-1">Run ML Prediction</h3>
            <p className="section-subtitle text-xs mb-4">Uses RandomForest Regressor on your uploaded data (or sample data)</p>
            {data && (
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="text-center p-3 bg-primary-50 dark:bg-primary-950/30 rounded-xl">
                  <p className="text-lg font-bold text-primary-600">{data.model_performance?.accuracy_pct}%</p>
                  <p className="text-xs text-slate-500">Accuracy</p>
                </div>
                <div className="text-center p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl">
                  <p className="text-lg font-bold text-emerald-600">{data.model_performance?.r2_score}</p>
                  <p className="text-xs text-slate-500">R² Score</p>
                </div>
                <div className="text-center p-3 bg-amber-50 dark:bg-amber-950/30 rounded-xl">
                  <p className="text-lg font-bold text-amber-600">{data.model_performance?.mae}</p>
                  <p className="text-xs text-slate-500">MAE</p>
                </div>
              </div>
            )}
          </div>
          <button onClick={predict} disabled={loading} className="btn-primary w-full justify-center py-3">
            {loading ? '⏳ Running ML Model...' : '🤖 Predict Demand'}
          </button>
        </div>
      </div>

      {data && (
        <>
          {/* Summary Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Avg Daily', value: data.summary.avg_predicted_daily, icon: '📊' },
              { label: 'Peak Day', value: data.summary.max_predicted_daily, icon: '📈' },
              { label: '30-Day Total', value: data.summary.total_predicted_30d?.toLocaleString(), icon: '📦' },
              { label: 'Spike Days', value: data.summary.spike_days, icon: '⚡' },
            ].map(s => (
              <div key={s.label} className="stat-card">
                <span className="text-xl">{s.icon}</span>
                <p className="text-xl font-bold text-primary-600 dark:text-primary-400">{s.value}</p>
                <p className="text-xs text-slate-500">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Daily Chart */}
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="section-title">30-Day Daily Forecast</h3>
              <span className="badge badge-red">🔴 Red dots = demand spikes</span>
            </div>
            <Line data={dailyChart} options={{
              responsive: true, maintainAspectRatio: true,
              plugins: { legend: { display: false }, tooltip: { callbacks: {
                afterLabel: (ctx) => {
                  const spike = data.demand_spikes?.find(s => s.date === data.daily_predictions?.[ctx.dataIndex]?.date);
                  return spike ? `⚡ Spike: ${spike.spike_factor}x average` : '';
                }
              }}},
              scales: { x: { grid: { display: false }, ticks: { maxRotation: 45 } }, y: { grid: { color: 'rgba(148,163,184,0.1)' } } }
            }} />
          </div>

          {/* Weekly Chart */}
          <div className="card p-5">
            <h3 className="section-title mb-4">Weekly Trends (Historical vs Predicted)</h3>
            <Bar data={weeklyChart} options={{
              responsive: true,
              plugins: { legend: { position: 'top' } },
              scales: { x: { grid: { display: false } }, y: { grid: { color: 'rgba(148,163,184,0.1)' } } }
            }} />
          </div>

          {/* Spike Alerts */}
          {data.demand_spikes?.length > 0 && (
            <div className="card p-5">
              <h3 className="section-title mb-3">⚡ Demand Spike Alerts</h3>
              <div className="space-y-2">
                {data.demand_spikes.map((s, i) => (
                  <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-100 dark:border-red-900">
                    <div>
                      <span className="font-semibold text-red-700 dark:text-red-400">{s.date}</span>
                      <span className="text-sm text-slate-600 dark:text-slate-400 ml-3">{s.predicted_orders} orders predicted</span>
                    </div>
                    <span className="badge badge-red">{s.spike_factor}x avg</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
