import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  Database,
  FileText,
  ImagePlus,
  LayoutDashboard,
  Loader2,
  Menu,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import { analyzeImage, analyzeText, combineResults } from './utils/diagnostics.js';
import { medicalKnowledge } from './data/medicalKnowledge.js';

const defaultText =
  'Isitma, yo‘tal, tomoq og‘rishi va holsizlik bor. Bugun bosh og‘rig‘i ham sezildi.';

const menuItems = [
  { id: 'dashboard', label: 'Boshqaruv paneli', icon: LayoutDashboard },
  { id: 'database', label: 'Ma’lumotlar bazasi', icon: Database },
  { id: 'analytics', label: 'Tahlillar', icon: BarChart3 },
];

const chartColors = ['#17705e', '#da4453', '#2f6f9f', '#b7791f', '#5b5f97', '#27856f'];

function ConfidenceChart({ results }) {
  const data = results.length
    ? results
    : medicalKnowledge.slice(0, 4).map((item, index) => ({
        id: item.id,
        name: item.name,
        confidence: [72, 61, 48, 34][index],
      }));

  return (
    <div className="chart-card">
      <div className="chart-head">
        <h3>Ehtimollik grafigi</h3>
        <span>{results.length ? 'Joriy tahlil' : 'Demo ko‘rsatkich'}</span>
      </div>
      <div className="bar-chart" aria-label="Kasallik ehtimolligi charti">
        {data.map((item, index) => (
          <div className="bar-row" key={item.id}>
            <span>{item.name}</span>
            <div className="bar-track">
              <i style={{ width: `${item.confidence}%`, background: chartColors[index % chartColors.length] }} />
            </div>
            <strong>{item.confidence}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function AreaDonutChart() {
  const areaCounts = medicalKnowledge.reduce((acc, item) => {
    acc[item.area] = (acc[item.area] ?? 0) + 1;
    return acc;
  }, {});
  const data = Object.entries(areaCounts);
  const total = data.reduce((sum, [, value]) => sum + value, 0);
  let offset = 0;

  return (
    <div className="chart-card">
      <div className="chart-head">
        <h3>Baza yo‘nalishlari</h3>
        <span>{total} ta profil</span>
      </div>
      <div className="donut-wrap">
        <svg className="donut" viewBox="0 0 120 120" role="img" aria-label="Kasallik yo‘nalishlari donut charti">
          <circle cx="60" cy="60" r="42" fill="none" stroke="#e7eeec" strokeWidth="18" />
          {data.map(([area, value], index) => {
            const dash = (value / total) * 263.89;
            const segment = (
              <circle
                key={area}
                cx="60"
                cy="60"
                r="42"
                fill="none"
                stroke={chartColors[index % chartColors.length]}
                strokeWidth="18"
                strokeDasharray={`${dash} ${263.89 - dash}`}
                strokeDashoffset={-offset}
                strokeLinecap="butt"
              />
            );
            offset += dash;
            return segment;
          })}
          <text x="60" y="57" textAnchor="middle" className="donut-total">
            {total}
          </text>
          <text x="60" y="74" textAnchor="middle" className="donut-label">
            kasallik
          </text>
        </svg>
        <div className="legend">
          {data.map(([area, value], index) => (
            <div key={area}>
              <span style={{ background: chartColors[index % chartColors.length] }} />
              <p>{area}</p>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MetricChart({ imageStats }) {
  const stats = imageStats?.stats ?? { redness: 0.11, brightness: 0.62, contrast: 0.28 };
  const data = [
    { label: 'Qizarish', value: stats.redness, scale: 1 },
    { label: 'Yorqinlik', value: stats.brightness, scale: 1 },
    { label: 'Kontrast', value: stats.contrast, scale: 1 },
  ];

  return (
    <div className="chart-card">
      <div className="chart-head">
        <h3>TensorFlow metrikalari</h3>
        <span>{imageStats ? 'Rasm asosida' : 'Demo holat'}</span>
      </div>
      <div className="metric-bars">
        {data.map((item, index) => (
          <div className="metric-bar" key={item.label}>
            <div>
              <i
                style={{
                  height: `${Math.max(8, Math.min(100, (item.value / item.scale) * 100))}%`,
                  background: chartColors[index % chartColors.length],
                }}
              />
            </div>
            <span>{item.label}</span>
            <strong>{item.value.toFixed(3)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [symptoms, setSymptoms] = useState(defaultText);
  const [photoUrl, setPhotoUrl] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [imageStats, setImageStats] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const videoRef = useRef(null);
  const imageRef = useRef(null);
  const streamRef = useRef(null);

  const riskLevel = useMemo(() => {
    if (!analysis) return 'Tahlil kutilmoqda';
    if (analysis.alerts.length) return 'Shoshilinch belgi bor';
    const top = analysis.results[0]?.confidence ?? 0;
    if (top > 75) return 'Yuqori moslik';
    if (top > 55) return 'O‘rtacha moslik';
    return 'Past moslik';
  }, [analysis]);

  const dashboardStats = useMemo(
    () => [
      { label: 'Kasallik profillari', value: medicalKnowledge.length, detail: 'lokal bazada' },
      { label: 'Joriy natijalar', value: analysis?.results.length ?? 0, detail: 'moslik topildi' },
      { label: 'Shoshilinch belgilar', value: analysis?.alerts.length ?? 0, detail: 'red flag' },
      { label: 'Eng yuqori moslik', value: `${analysis?.results[0]?.confidence ?? 0}%`, detail: riskLevel },
    ],
    [analysis, riskLevel],
  );

  const startCamera = async () => {
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch (error) {
      setCameraError('Kamera ochilmadi. Brauzer ruxsatini tekshiring yoki rasm yuklang.');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 960;
    canvas.height = video.videoHeight || 720;
    const context = canvas.getContext('2d');
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    setPhotoUrl(canvas.toDataURL('image/jpeg', 0.92));
    stopCamera();
  };

  const onUpload = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setPhotoUrl(URL.createObjectURL(file));
    setImageStats(null);
  };

  const runAnalysis = async () => {
    setIsAnalyzing(true);
    const textResult = analyzeText(symptoms);
    let imageResult = null;

    if (photoUrl && imageRef.current?.complete) {
      imageResult = await analyzeImage(imageRef.current);
      setImageStats(imageResult);
    }

    const results = combineResults(textResult, imageResult);
    setAnalysis({ alerts: textResult.alerts, results, generatedAt: new Date().toLocaleTimeString('uz-UZ') });
    setActiveTab('analytics');
    setIsAnalyzing(false);
  };

  return (
    <main className="app-layout">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Asosiy menyu">
        <div className="brand">
          <span className="brand-mark">
            <Stethoscope size={24} />
          </span>
          <div>
            <p>MedDiagnostics</p>
            <span>AI diagnostika</span>
          </div>
        </div>

        <nav className="side-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                className={activeTab === item.id ? 'active' : ''}
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={19} />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-note">
          <Activity size={18} />
          <span>{riskLevel}</span>
        </div>
      </aside>

      <div className="content-shell">
        <section className="topbar" aria-label="MedDiagnostics boshqaruv paneli">
          <button type="button" className="menu-toggle" onClick={() => setSidebarOpen((value) => !value)}>
            {sidebarOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <div>
            <h1>{menuItems.find((item) => item.id === activeTab)?.label}</h1>
            <p>Real vaqt rejimida lokal frontend tahlil va vizual monitoring</p>
          </div>
          <div className="status-pill">
            <Activity size={18} />
            <span>{riskLevel}</span>
          </div>
        </section>

        {activeTab === 'dashboard' && (
          <>
            <section className="stat-grid">
              {dashboardStats.map((item) => (
                <article className="stat-card" key={item.label}>
                  <span>{item.label}</span>
                  <strong>{item.value}</strong>
                  <p>{item.detail}</p>
                </article>
              ))}
            </section>

            <section className="workspace">
              <div className="input-panel">
                <div className="section-title">
                  <FileText size={20} />
                  <h2>Kasallik va simptomlarni kiriting</h2>
                </div>
                <textarea
                  value={symptoms}
                  onChange={(event) => setSymptoms(event.target.value)}
                  placeholder="Masalan: isitma, yo‘tal, toshma, qichishish, ko‘z qizarishi..."
                />
                <div className="quick-actions">
                  <button type="button" onClick={() => setSymptoms(defaultText)}>
                    <RefreshCw size={17} />
                    Namuna
                  </button>
                  <button type="button" onClick={() => setSymptoms('Teri qizarishi, qichishish va mayda toshma bor.')}>
                    <Sparkles size={17} />
                    Teri testi
                  </button>
                </div>
              </div>

              <div className="camera-panel">
                <div className="section-title">
                  <Camera size={20} />
                  <h2>Kamera yoki rasm orqali analiz</h2>
                </div>

                <div className="media-frame">
                  {cameraActive ? (
                    <video ref={videoRef} playsInline muted />
                  ) : photoUrl ? (
                    <img ref={imageRef} src={photoUrl} alt="Tahlil uchun tanlangan rasm" crossOrigin="anonymous" />
                  ) : (
                    <div className="empty-media">
                      <ImagePlus size={42} />
                      <span>Rasm yuklang yoki kamera orqali surat oling</span>
                    </div>
                  )}
                </div>

                {cameraError && <p className="error-text">{cameraError}</p>}

                <div className="camera-actions">
                  {cameraActive ? (
                    <button type="button" className="primary" onClick={capturePhoto}>
                      <Camera size={18} />
                      Suratga olish
                    </button>
                  ) : (
                    <button type="button" onClick={startCamera}>
                      <Camera size={18} />
                      Kamerani ochish
                    </button>
                  )}
                  <label className="file-button">
                    <Upload size={18} />
                    Rasm yuklash
                    <input type="file" accept="image/*" capture="environment" onChange={onUpload} />
                  </label>
                </div>

                <button
                  type="button"
                  className="analyze-button"
                  onClick={runAnalysis}
                  disabled={isAnalyzing || !symptoms.trim()}
                >
                  {isAnalyzing ? <Loader2 className="spin" size={20} /> : <CheckCircle2 size={20} />}
                  Tahlil qilish
                </button>
              </div>
            </section>

            <section className="charts-grid">
              <ConfidenceChart results={analysis?.results ?? []} />
              <AreaDonutChart />
              <MetricChart imageStats={imageStats} />
            </section>
          </>
        )}

        {activeTab === 'database' && (
          <section className="database-view">
            <div className="section-title">
              <Database size={20} />
              <h2>Lokal ma’lumotlar bazasi</h2>
            </div>
            <div className="database-grid">
              {medicalKnowledge.map((item) => (
                <article className="database-card" key={item.id}>
                  <div>
                    <h3>{item.name}</h3>
                    <span>{item.area} • {item.urgency}</span>
                  </div>
                  <div className="symptom-tags">
                    {item.symptoms.map((symptom) => (
                      <span key={symptom}>{symptom}</span>
                    ))}
                  </div>
                  <p>{item.recommendations[0]}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {activeTab === 'analytics' && (
          <>
            <section className="charts-grid analytics-charts">
              <ConfidenceChart results={analysis?.results ?? []} />
              <AreaDonutChart />
              <MetricChart imageStats={imageStats} />
            </section>

            <section className="results-grid">
              <div className="results-panel">
                <div className="section-title">
                  <ShieldAlert size={20} />
                  <h2>Natijalar va tavsiyalar</h2>
                </div>

                {!analysis ? (
                  <div className="empty-result">
                    <Search size={36} />
                    <p>Boshqaruv panelida matn yoki rasm kiritib tahlil qiling.</p>
                  </div>
                ) : (
                  <>
                    {analysis.alerts.length > 0 && (
                      <div className="alert-box">
                        <AlertTriangle size={20} />
                        <span>Shoshilinch simptomlar aniqlandi: {analysis.alerts.join(', ')}</span>
                      </div>
                    )}

                    <div className="result-list">
                      {analysis.results.map((item) => (
                        <article className="result-card" key={item.id}>
                          <div className="result-head">
                            <div>
                              <h3>{item.name}</h3>
                              <span>{item.area} • {item.urgency}</span>
                            </div>
                            <strong>{item.confidence}%</strong>
                          </div>
                          <div className="confidence-track">
                            <span style={{ width: `${item.confidence}%` }} />
                          </div>
                          <p>{item.evidence}</p>
                          <ul>
                            {item.recommendations.map((recommendation) => (
                              <li key={recommendation}>{recommendation}</li>
                            ))}
                          </ul>
                        </article>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <aside className="insight-panel">
                <h2>TensorFlow.js ko‘rsatkichlari</h2>
                <div className="metric">
                  <span>Qizarish</span>
                  <strong>{imageStats ? imageStats.stats.redness.toFixed(3) : '0.000'}</strong>
                </div>
                <div className="metric">
                  <span>Yorqinlik</span>
                  <strong>{imageStats ? imageStats.stats.brightness.toFixed(3) : '0.000'}</strong>
                </div>
                <div className="metric">
                  <span>Kontrast</span>
                  <strong>{imageStats ? imageStats.stats.contrast.toFixed(3) : '0.000'}</strong>
                </div>
                <p className="notice">
                  Bu prototip offline demo uchun mo‘ljallangan. Yakuniy tibbiy xulosa faqat shifokor ko‘rigi,
                  laborator tekshiruvlar va validatsiyadan o‘tgan model bilan berilishi kerak.
                </p>
              </aside>
            </section>
          </>
        )}
      </div>

      {sidebarOpen && (
        <button type="button" className="sidebar-backdrop" aria-label="Menyuni yopish" onClick={() => setSidebarOpen(false)} />
      )}
    </main>
  );
}

export default App;
