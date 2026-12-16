import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LangContext';
import { useNavigate } from 'react-router-dom';
import { adminAPI, coursesAPI, clearApiCache } from '../api/client';
import {
    LayoutDashboard, Users, BookOpen, FileText, CreditCard, Gamepad2, Award,
    Plus, Trash2, Check, X, Eye, EyeOff, Loader, Send, Edit3, ChevronDown, ChevronRight, ChevronUp,
    Layers, FolderOpen, PlayCircle, Save, RefreshCw, AlertCircle, Search,
    MessageCircle, ArrowLeft, ExternalLink, TrendingUp, BarChart3, DollarSign,
    Clock, CheckCircle, XCircle, Activity, Database
} from 'lucide-react';
import { chatAPI } from '../api/client';
import './AdminPage.css';

// IMPORTANT: Modal TASHQARIDA e'lon qilingan — har safar qaytadan yaratilmaydi
function Modal({ open, title, children, onClose }) {
    if (!open) return null;
    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-box" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>{title}</h3>
                    <button className="modal-close" onClick={onClose}><X size={18} /></button>
                </div>
                <div className="modal-body">{children}</div>
            </div>
        </div>
    );
}


// ==================== DASHBOARD INTERACTIVE CHARTS ====================

// 1. Monthly Revenue Area/Bar Chart
function RevenueTimelineChart({ data = [], showPayments = true }) {
    const [hoveredIdx, setHoveredIdx] = useState(null);
    if (!data || data.length === 0) return <p className="empty-text">Ma'lumot topilmadi</p>;

    const maxRev = Math.max(...data.map(d => d.revenue), 1000);
    const chartHeight = 160;
    const chartWidth = 500;
    const paddingX = 40;
    const paddingY = 24;

    const points = data.map((d, i) => {
        const x = paddingX + (i * (chartWidth - paddingX * 2)) / (data.length - 1 || 1);
        const y = chartHeight - paddingY - (d.revenue / maxRev) * (chartHeight - paddingY * 2);
        return { x, y, ...d };
    });

    const areaPath = `M ${points[0].x} ${chartHeight - paddingY} ` +
        points.map(p => `L ${p.x} ${p.y}`).join(' ') +
        ` L ${points[points.length - 1].x} ${chartHeight - paddingY} Z`;

    const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

    return (
        <div className="chart-box">
            <div className="chart-svg-wrap">
                <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="revenue-svg">
                    <defs>
                        <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.45" />
                            <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.0" />
                        </linearGradient>
                    </defs>

                    {/* Grid lines */}
                    {[0, 0.5, 1].map((pct, idx) => {
                        const y = chartHeight - paddingY - pct * (chartHeight - paddingY * 2);
                        return (
                            <g key={idx}>
                                <line x1={paddingX} y1={y} x2={chartWidth - paddingX} y2={y} stroke="var(--border)" strokeDasharray="3 3" opacity="0.6" />
                                <text x={paddingX - 6} y={y + 4} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                                    {showPayments ? `${Math.round((maxRev * pct) / 1000)}k` : '***'}
                                </text>
                            </g>
                        );
                    })}

                    {/* Area under curve */}
                    <path d={areaPath} fill="url(#revGrad)" />

                    {/* Curve line */}
                    <path d={linePath} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />

                    {/* Data Points */}
                    {points.map((p, i) => (
                        <g key={i} className="chart-point-group" onMouseEnter={() => setHoveredIdx(i)} onMouseLeave={() => setHoveredIdx(null)}>
                            <circle cx={p.x} cy={p.y} r={hoveredIdx === i ? 6 : 4} fill={hoveredIdx === i ? '#4f46e5' : 'var(--bg-card)'} stroke="#4f46e5" strokeWidth="2" style={{ cursor: 'pointer', transition: 'all 0.2s ease' }} />
                            {/* X-axis labels */}
                            <text x={p.x} y={chartHeight - 6} textAnchor="middle" fontSize="11" fill="var(--text-muted)" fontWeight="600">
                                {p.label}
                            </text>
                        </g>
                    ))}
                </svg>

                {/* Tooltip */}
                {hoveredIdx !== null && points[hoveredIdx] && (
                    <div className="chart-tooltip animate-fade">
                        <strong>{points[hoveredIdx].fullLabel}</strong>
                        <div>Daromad: <span>{showPayments ? `${points[hoveredIdx].revenue.toLocaleString()} so'm` : '***'}</span></div>
                        <small>{points[hoveredIdx].count} ta to'lov</small>
                    </div>
                )}
            </div>
        </div>
    );
}

// 2. Module Revenue Donut Chart
function ModuleDonutChart({ moduleStats = [], totalRevenue = 0, showPayments = true }) {
    const [hoveredIdx, setHoveredIdx] = useState(null);
    if (!moduleStats || moduleStats.length === 0) return <p className="empty-text">Hali to'lovlar yo'q</p>;

    const palette = ['#4f46e5', '#06b6d4', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];
    const radius = 58;
    const strokeWidth = 22;
    const circumference = 2 * Math.PI * radius;

    let accumulatedPct = 0;
    const total = totalRevenue || moduleStats.reduce((s, m) => s + m.revenue, 0) || 1;

    const segments = moduleStats.map((m, idx) => {
        const pct = (m.revenue / total) * 100;
        const strokeDasharray = `${(pct / 100) * circumference} ${circumference}`;
        const strokeDashoffset = -((accumulatedPct / 100) * circumference);
        accumulatedPct += pct;
        return {
            ...m,
            pct: Math.round(pct),
            color: palette[idx % palette.length],
            strokeDasharray,
            strokeDashoffset
        };
    });

    const activeSeg = hoveredIdx !== null ? segments[hoveredIdx] : null;

    return (
        <div className="donut-chart-container">
            <div className="donut-svg-wrap">
                <svg viewBox="0 0 160 160" className="donut-svg">
                    <circle cx="80" cy="80" r={radius} fill="none" stroke="var(--bg-input)" strokeWidth={strokeWidth} opacity="0.3" />
                    {segments.map((s, idx) => (
                        <circle
                            key={s.name}
                            cx="80"
                            cy="80"
                            r={radius}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={hoveredIdx === idx ? strokeWidth + 4 : strokeWidth}
                            strokeDasharray={s.strokeDasharray}
                            strokeDashoffset={s.strokeDashoffset}
                            strokeLinecap="round"
                            style={{
                                cursor: 'pointer',
                                transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                                transform: 'rotate(-90deg)',
                                transformOrigin: '50% 50%'
                            }}
                            onMouseEnter={() => setHoveredIdx(idx)}
                            onMouseLeave={() => setHoveredIdx(null)}
                        />
                    ))}
                </svg>
                <div className="donut-center-info">
                    {activeSeg ? (
                        <>
                            <span className="donut-center-val" style={{ color: activeSeg.color }}>{activeSeg.pct}%</span>
                            <span className="donut-center-label">{activeSeg.name.slice(0, 14)}</span>
                        </>
                    ) : (
                        <>
                            <span className="donut-center-val">{segments.length}</span>
                            <span className="donut-center-label">Modul</span>
                        </>
                    )}
                </div>
            </div>

            <div className="donut-legend">
                {segments.map((s, idx) => (
                    <div
                        key={s.name}
                        className={`donut-legend-item ${hoveredIdx === idx ? 'active' : ''}`}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                    >
                        <span className="donut-legend-color" style={{ background: s.color }}></span>
                        <div className="donut-legend-info">
                            <div className="donut-legend-row">
                                <span className="donut-legend-name">{s.name}</span>
                                <span className="donut-legend-pct">{s.pct}%</span>
                            </div>
                            <small className="donut-legend-amount">
                                {showPayments ? `${s.revenue.toLocaleString()} so'm` : '***'} ({s.count} ta)
                            </small>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

// 3. Payment Statuses Donut / Breakdown Chart
function StatusBreakdownChart({ stats, showPayments = true }) {
    if (!stats) return null;
    const { approved = 0, pending = 0, rejected = 0, total = 0 } = stats;

    const items = [
        { key: 'approved', label: 'Tasdiqlangan', count: approved, color: '#10b981', icon: CheckCircle },
        { key: 'pending', label: 'Kutilayotgan', count: pending, color: '#f59e0b', icon: Clock },
        { key: 'rejected', label: 'Bekor qilingan', count: rejected, color: '#ef4444', icon: XCircle },
    ];

    return (
        <div className="status-breakdown-card">
            {/* Multi-segment progress bar */}
            <div className="status-bar-track">
                {items.map(it => {
                    const pct = total > 0 ? (it.count / total) * 100 : 0;
                    if (pct === 0) return null;
                    return (
                        <div
                            key={it.key}
                            className="status-bar-segment"
                            style={{
                                width: `${pct}%`,
                                background: it.color
                            }}
                            title={`${it.label}: ${it.count} ta (${Math.round(pct)}%)`}
                        />
                    );
                })}
            </div>

            <div className="status-badges-grid">
                {items.map(it => {
                    const Icon = it.icon;
                    const pct = total > 0 ? Math.round((it.count / total) * 100) : 0;
                    return (
                        <div key={it.key} className="status-badge-item" style={{ borderLeft: `3px solid ${it.color}` }}>
                            <div className="status-badge-header">
                                <Icon size={14} style={{ color: it.color }} />
                                <span>{it.label}</span>
                            </div>
                            <div className="status-badge-numbers">
                                <strong>{showPayments ? it.count : '***'}</strong>
                                <small>({pct}%)</small>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

// 4. Database Storage Circular Gauge Chart
function DatabaseGaugeChart({ dbUsedMb = 16, dbMaxMb = 512, dbUsedPercent = 3.1, dbPretty = '16 MB' }) {
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    // 240 degree arc gauge
    const arcPercent = Math.min(Math.max(dbUsedPercent, 1), 100);
    const gaugeStroke = (arcPercent / 100) * circumference * 0.75;
    const remainingStroke = circumference * 0.75 - gaugeStroke;

    const isHigh = dbUsedPercent > 80;
    const color = isHigh ? '#ef4444' : dbUsedPercent > 50 ? '#f59e0b' : '#06b6d4';

    return (
        <div className="db-gauge-wrap">
            <div className="db-gauge-svg-box">
                <svg viewBox="0 0 100 100" className="db-gauge-svg">
                    <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="none"
                        stroke="var(--bg-input)"
                        strokeWidth="8"
                        strokeDasharray={`${circumference * 0.75} ${circumference * 0.25}`}
                        strokeDashoffset={-circumference * 0.125}
                        strokeLinecap="round"
                    />
                    <circle
                        cx="50"
                        cy="50"
                        r={radius}
                        fill="none"
                        stroke={color}
                        strokeWidth="8"
                        strokeDasharray={`${gaugeStroke} ${remainingStroke + circumference * 0.25}`}
                        strokeDashoffset={-circumference * 0.125}
                        strokeLinecap="round"
                        style={{ transition: 'stroke-dasharray 1s ease' }}
                    />
                </svg>
                <div className="db-gauge-val">
                    <span className="db-gauge-num" style={{ color }}>{dbUsedPercent}%</span>
                    <small>Band</small>
                </div>
            </div>
            <div className="db-gauge-info">
                <div className="db-gauge-stat">
                    <span className="db-gauge-label">Ishlatildi:</span>
                    <strong>{dbPretty || `${dbUsedMb} MB`}</strong>
                </div>
                <div className="db-gauge-stat">
                    <span className="db-gauge-label">Chegara:</span>
                    <span>{dbMaxMb} MB (Neon Free)</span>
                </div>
                <div className="db-gauge-stat">
                    <span className="db-gauge-label">Qoldi:</span>
                    <span style={{ color: '#10b981', fontWeight: 600 }}>{Math.max(dbMaxMb - dbUsedMb, 0)} MB</span>
                </div>
            </div>
        </div>
    );
}

export default function AdminPage() {
    const { user, isAdmin } = useAuth();
    const navigate = useNavigate();
    const { t } = useLang();
    const [tab, setTab] = useState('dashboard');
    const [newAdminPhone, setNewAdminPhone] = useState('+998');
    const [newAdminName, setNewAdminName] = useState('');
    const [addingAdmin, setAddingAdmin] = useState(false);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [msg, setMsg] = useState('');

    // Select dropdown data
    const [modules, setModules] = useState([]);
    const [courses, setCourses] = useState([]);
    const [lessons, setLessons] = useState([]);
    const [students, setStudents] = useState([]);

    // Cascading select states
    const [selModule, setSelModule] = useState('');
    const [selCourse, setSelCourse] = useState('');
    const [selLesson, setSelLesson] = useState('');

    // Form data
    const [formData, setFormData] = useState({});

    // Content sub-tabs
    const [contentTab, setContentTab] = useState('modules');

    // Edit mode
    const [editingId, setEditingId] = useState(null);
    const [editData, setEditData] = useState({});

    // Modal
    const [modalOpen, setModalOpen] = useState(false);
    const [modalType, setModalType] = useState('');

    // Chat state
    const [conversations, setConversations] = useState([]);
    const [selectedChat, setSelectedChat] = useState(null);
    const [chatMessages, setChatMessages] = useState([]);
    const [chatReply, setChatReply] = useState('');
    const [chatLoading, setChatLoading] = useState(false);

    // Check image modal & Homework preview modal
    const [checkImageUrl, setCheckImageUrl] = useState(null);
    const [hwPreview, setHwPreview] = useState(null);

    const resolveFileUrl = (url) => {
        if (!url) return '';
        const trimmed = String(url).trim();
        if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:')) {
            return trimmed;
        }
        if (trimmed.startsWith('/')) {
            return `${import.meta.env.VITE_API_URL || ''}${trimmed}`;
        }
        return `https://${trimmed}`;
    };

    const isImageFile = (url) => {
        if (!url) return false;
        const u = String(url).toLowerCase();
        if (u.startsWith('data:image/')) return true;
        if (u.includes('/image/upload/')) return true;
        if (u.includes('encrypted-tbn0.gstatic.com/images')) return true;
        return /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?|#|$)/i.test(u);
    };

    const isPdfFile = (url) => {
        if (!url) return false;
        const u = String(url).toLowerCase();
        if (u.startsWith('data:application/pdf')) return true;
        return /\.pdf(\?|#|$)/i.test(u);
    };

    // Test questions form
    const [testQuestions, setTestQuestions] = useState([]);

    // Existing content lists
    const [existingModules, setExistingModules] = useState([]);
    const [existingCourses, setExistingCourses] = useState([]);
    const [existingLessons, setExistingLessons] = useState([]);
    const [existingExams, setExistingExams] = useState([]);

    // Certificate applications & file uploads
    const [certApplications, setCertApplications] = useState([]);
    const [certImageFile, setCertImageFile] = useState(null);
    const [certPdfFile, setCertPdfFile] = useState(null);

    // Site settings (Footer, contact phone, teacher name, bot, card info)
    const [siteSettings, setSiteSettings] = useState({
        platform_title: "Turon Ta'lim",
        footer_desc: "Online ta'lim platformasi — Professional IT ko'nikmalar",
        contact_phone: '+998 95 200 00 66',
        teacher_name: 'Muhammaddiyor Orifjonov',
        bot_username: '@mdevsayt_bot',
        copyright_text: "© 2024 Turon Ta'lim. Barcha huquqlar himoyalangan.",
        card_number: '5614 6819 0511 2722',
        card_holder: 'Orifjonov Muhammaddiyor',
        card_expiry: '07/30',
    });

    // Student detail modal
    const [studentDetail, setStudentDetail] = useState(null);
    const [studentDetailLoading, setStudentDetailLoading] = useState(false);

    // Existing test for editing
    const [existingTest, setExistingTest] = useState(null);

    // Payment statistics
    const [paymentStats, setPaymentStats] = useState(null);

    // Toggle visibility for dashboard sections
    const [showPayments, setShowPayments] = useState(true);
    const [showStudents, setShowStudents] = useState(true);

    useEffect(() => {
        if (!isAdmin) { navigate('/'); return; }
        loadTab();
    }, [tab, isAdmin]);

    useEffect(() => { loadSelectData(); }, []);

    useEffect(() => {
        if (selModule) {
            adminAPI.getCoursesSelect(selModule).then(r => setCourses(r.data)).catch(() => { });
        } else { setCourses([]); }
    }, [selModule]);

    useEffect(() => {
        if (selCourse) {
            adminAPI.getLessonsSelect(selCourse).then(r => setLessons(r.data)).catch(() => { });
            loadLessonsForCourse(selCourse);
        } else { setLessons([]); }
    }, [selCourse]);

    const loadSelectData = async () => {
        try {
            const [mRes, sRes] = await Promise.all([
                adminAPI.getModulesSelect(),
                adminAPI.getStudentsSelect()
            ]);
            setModules(mRes.data);
            setStudents(sRes.data);
        } catch { }
    };

    const loadLessonsForCourse = async (courseId) => {
        try {
            const r = await adminAPI.getLessons(courseId);
            setExistingLessons(r.data);
        } catch { }
    };

    const loadTab = async () => {
        setLoading(true); setMsg('');
        try {
            switch (tab) {
                case 'dashboard': {
                    const [dashRes, payRes] = await Promise.all([
                        adminAPI.dashboard(),
                        adminAPI.getPayments()
                    ]);
                    setData(dashRes.data);
                    // Compute payment statistics
                    const payments = payRes.data || [];
                    const now = new Date();
                    const thisMonth = now.getMonth();
                    const thisYear = now.getFullYear();
                    const approved = payments.filter(p => p.status === 'approved' || p.status === 'auto_approved');
                    const monthPayments = approved.filter(p => {
                        const d = new Date(p.created_at);
                        return d.getMonth() === thisMonth && d.getFullYear() === thisYear;
                    });
                    const totalRevenue = approved.reduce((s, p) => s + (p.amount || 0), 0);
                    const monthRevenue = monthPayments.reduce((s, p) => s + (p.amount || 0), 0);
                    // Module profitability & stats calculation
                    const moduleMap = {};
                    approved.forEach(p => {
                        const name = p.module_name || 'Noma\'lum';
                        if (!moduleMap[name]) moduleMap[name] = { name, revenue: 0, count: 0 };
                        moduleMap[name].revenue += (p.amount || 0);
                        moduleMap[name].count += 1;
                    });
                    const moduleStats = Object.values(moduleMap).sort((a, b) => b.revenue - a.revenue);
                    const maxRevenue = moduleStats.length > 0 ? moduleStats[0].revenue : 1;

                    // Monthly timeline (last 6 months)
                    const monthNames = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun', 'Iyul', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
                    const monthlyTimeline = [];
                    for (let i = 5; i >= 0; i--) {
                        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                        const mIdx = d.getMonth();
                        const y = d.getFullYear();
                        const mPayments = approved.filter(p => {
                            const pd = new Date(p.created_at);
                            return pd.getMonth() === mIdx && pd.getFullYear() === y;
                        });
                        const rev = mPayments.reduce((s, p) => s + (p.amount || 0), 0);
                        monthlyTimeline.push({
                            label: monthNames[mIdx],
                            fullLabel: `${monthNames[mIdx]} ${y}`,
                            revenue: rev,
                            count: mPayments.length
                        });
                    }

                    // Payment status distribution
                    const pendingCount = payments.filter(p => p.status === 'pending').length;
                    const rejectedCount = payments.filter(p => p.status === 'rejected').length;
                    const approvedCount = approved.length;
                    const totalPaymentsCount = payments.length || 1;

                    setPaymentStats({
                        totalPayments: approved.length,
                        monthPayments: monthPayments.length,
                        totalRevenue,
                        monthRevenue,
                        pendingCount,
                        rejectedCount,
                        moduleStats,
                        maxRevenue,
                        recentPayments: approved.slice(0, 6),
                        monthlyTimeline,
                        statusStats: {
                            approved: approvedCount,
                            pending: pendingCount,
                            rejected: rejectedCount,
                            total: payments.length,
                            approvedPct: Math.round((approvedCount / totalPaymentsCount) * 100),
                            pendingPct: Math.round((pendingCount / totalPaymentsCount) * 100),
                            rejectedPct: Math.round((rejectedCount / totalPaymentsCount) * 100)
                        }
                    });
                    break;
                }
                case 'students': setData((await adminAPI.getStudents()).data); break;
                case 'payments': setData((await adminAPI.getPayments()).data); break;
                case 'homework': setData((await adminAPI.getHomeworkSubmissions()).data); break;
                case 'certificates': {
                    const [certsRes, appsRes, examsRes] = await Promise.allSettled([
                        adminAPI.getCertificates(),
                        adminAPI.getCertificateApplications(),
                        adminAPI.getExams(),
                    ]);
                    if (certsRes.status === 'fulfilled') setData(certsRes.value.data);
                    if (appsRes.status === 'fulfilled') setCertApplications(appsRes.value.data || []);
                    if (examsRes.status === 'fulfilled') setExistingExams(examsRes.value.data || []);
                    break;
                }
                case 'content': await loadContentData(); break;
                case 'chat': await loadConversations(); break;
                case 'settings': {
                    const sRes = await adminAPI.getSiteSettings();
                    if (sRes.data) setSiteSettings(prev => ({ ...prev, ...sRes.data }));
                    break;
                }
            }
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const loadContentData = async () => {
        try {
            const [mRes, exRes] = await Promise.allSettled([
                coursesAPI.getModules(),
                adminAPI.getExams(),
            ]);
            if (mRes.status === 'fulfilled') {
                setExistingModules(mRes.value.data);
                const allCourses = [];
                mRes.value.data.forEach(m => { if (m.courses) allCourses.push(...m.courses.map(c => ({ ...c, module_name: m.name }))); });
                setExistingCourses(allCourses);
            }
            if (exRes.status === 'fulfilled') {
                setExistingExams(exRes.value.data || []);
            }
        } catch { }
    };

    const loadConversations = async () => {
        try {
            const res = await chatAPI.getConversations();
            setConversations(res.data);
        } catch (err) { console.error(err); }
    };

    const openChat = async (studentId) => {
        setChatLoading(true);
        setSelectedChat(studentId);
        try {
            const res = await chatAPI.getStudentMessages(studentId);
            setChatMessages(res.data);
        } catch (err) { console.error(err); }
        setChatLoading(false);
    };

    const sendReply = async () => {
        if (!chatReply.trim() || !selectedChat) return;
        try {
            await chatAPI.adminReply(selectedChat, { message: chatReply });
            setChatReply('');
            const res = await chatAPI.getStudentMessages(selectedChat);
            setChatMessages(res.data);
            await loadConversations();
        } catch (err) { showMsg('Xabar yuborilmadi', true); }
    };

    const showMsg = (text, isError = false) => {
        setMsg(isError ? '❌ ' + text : '✅ ' + text);
        setTimeout(() => setMsg(''), 4000);
    };

    const loadStudentDetail = async (studentId) => {
        setStudentDetailLoading(true);
        try {
            const res = await adminAPI.getStudent(studentId);
            setStudentDetail(res.data);
        } catch (err) { showMsg('Talaba ma\'lumotlari yuklanmadi', true); }
        setStudentDetailLoading(false);
    };

    const loadTestForLesson = async (lessonId) => {
        try {
            const les = lessons.find(l => l.id === parseInt(lessonId));
            if (les?.has_test) {
                // We need to find the test for this lesson
                const res = await adminAPI.getLessons(selCourse);
                const lesData = res.data.find(l => l.id === parseInt(lessonId));
                if (lesData) {
                    // Try fetching existing test
                    try {
                        // Search for test by iterating tests endpoint - admin has test get by id
                        // But we need to use the lesson's test - let's try getTest via course lessons
                    } catch { }
                }
            }
            setExistingTest(null);
        } catch { setExistingTest(null); }
    };

    // Open modal
    const openModal = (type, preset = {}) => {
        setModalType(type);
        setFormData(preset || {});
        setCertImageFile(null);
        setCertPdfFile(null);
        // Always start with 10 questions for lesson tests, or 30 questions for certificate exam
        if (type === 'test') {
            const qs = [];
            for (let i = 0; i < 10; i++) {
                qs.push({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'a', order: i + 1 });
            }
            setTestQuestions(qs);
        } else if (type === 'certExam') {
            const count = preset.total_questions || 30;
            const qs = [];
            for (let i = 0; i < count; i++) {
                qs.push({ question: '', option_a: '', option_b: '', option_c: '', option_d: '', correct_option: 'a', order: i + 1 });
            }
            setTestQuestions(qs);
            setFormData({
                title: preset.title || 'Sertifikat imtihoni',
                passing_score: preset.passing_score || 25,
                time_limit: preset.time_limit || 1800,
                course_id: preset.course_id || selCourse || '',
                ...preset,
            });
        } else {
            setTestQuestions([]);
        }
        setModalOpen(true);
    };

    const closeModal = () => {
        setModalOpen(false);
        setModalType('');
        setFormData({});
    };

    // Add test question
    const addQuestion = () => {
        setTestQuestions(prev => [...prev, {
            question: '', option_a: '', option_b: '', option_c: '', option_d: '',
            correct_option: 'a', order: prev.length + 1
        }]);
    };

    const updateQuestion = (index, field, value) => {
        setTestQuestions(prev => prev.map((q, i) => i === index ? { ...q, [field]: value } : q));
    };

    const removeQuestion = (index) => {
        setTestQuestions(prev => prev.filter((_, i) => i !== index));
    };

    const handleAction = async (action, ...args) => {
        setSubmitting(true);
        try {
            switch (action) {
                case 'approvePayment': await adminAPI.reviewPayment(args[0], { status: 'approved', admin_comment: 'Tasdiqlandi' }); break;
                case 'rejectPayment': {
                    const reason = prompt("{t('admReject')} sababi:");
                    if (!reason) { setSubmitting(false); return; }
                    await adminAPI.reviewPayment(args[0], { status: 'rejected', admin_comment: reason }); break;
                }
                case 'grantModule': {
                    await adminAPI.grantModule(args[0], args[1]);
                    if (studentDetail && studentDetail.id === args[0]) {
                        const res = await adminAPI.getStudent(args[0]);
                        setStudentDetail(res.data);
                    }
                    break;
                }
                case 'gradeHomework': await adminAPI.gradeHomework(args[0], { score: parseInt(args[1]), admin_comment: args[2] }); break;
                case 'deleteStudent': if (confirm("O'chirishni tasdiqlang")) await adminAPI.deleteStudent(args[0]); break;
                case 'toggleStudent': await adminAPI.updateStudent(args[0], { is_active: args[1] }); break;
                case 'createModule': await adminAPI.createModule(formData); closeModal(); break;
                case 'updateModule': await adminAPI.updateModule(args[0], editData); setEditingId(null); break;
                case 'deleteModule': if (confirm("Modulni o'chirasizmi?")) await adminAPI.deleteModule(args[0]); break;
                case 'createCourse': await adminAPI.createCourse({ ...formData, module_id: parseInt(selModule) }); closeModal(); break;
                case 'updateCourse': await adminAPI.updateCourse(args[0], editData); setEditingId(null); break;
                case 'deleteCourse': if (confirm("Kursni o'chirasizmi?")) await adminAPI.deleteCourse(args[0]); break;
                case 'createLesson': await adminAPI.createLesson({ ...formData, course_id: parseInt(selCourse) }); closeModal(); break;
                case 'updateLesson': await adminAPI.updateLesson(args[0], editData); setEditingId(null); break;
                case 'deleteLesson': if (confirm("Darsni o'chirasizmi?")) await adminAPI.deleteLesson(args[0]); break;
                case 'createTest': {
                    // Validate exactly 10 questions
                    const validQs = testQuestions.filter(q => q.question.trim() && q.option_a.trim() && q.option_b.trim() && q.option_c.trim() && q.option_d.trim());
                    if (validQs.length !== 10) {
                        showMsg(`Aynan 10 ta to'liq savol kerak! Hozir ${validQs.length} ta to'ldirilgan`, true);
                        setSubmitting(false);
                        return;
                    }
                    await adminAPI.createTest({
                        lesson_id: parseInt(selLesson),
                        title: formData.title || 'Test',
                        time_limit: parseInt(formData.time_limit) || 420,
                        passing_score: parseInt(formData.passing_score) || 7,
                        questions: validQs
                    });
                    closeModal(); break;
                }
                case 'deleteTestByLesson': await adminAPI.deleteTestByLesson(args[0]); if (selCourse) { adminAPI.getLessonsSelect(selCourse).then(r => setLessons(r.data)).catch(() => { }); } break;
                case 'deleteTest': if (confirm("Testni o'chirasizmi?")) await adminAPI.deleteTest(args[0]); break;
                case 'createHomework': await adminAPI.createHomework({
                    lesson_id: parseInt(selLesson),
                    title: formData.title,
                    description: formData.description,
                    deadline_hours: parseInt(formData.deadline_hours) || 24
                }); closeModal(); break;
                case 'deleteHomework': if (confirm("Vazifani o'chirasizmi?")) await adminAPI.deleteHomework(args[0]); break;
                case 'createGame': await adminAPI.createGame({
                    lesson_id: parseInt(selLesson),
                    title: formData.title,
                    description: formData.description,
                    task_data: formData.task_data
                }); closeModal(); break;
                case 'deleteGame': if (confirm("O'yinni o'chirasizmi?")) await adminAPI.deleteGame(args[0]); break;
                case 'createCertExam': {
                    const targetCourseId = parseInt(formData.course_id || selCourse);
                    if (!targetCourseId) {
                        showMsg('Avval kursni tanlang!', true);
                        setSubmitting(false);
                        return;
                    }
                    const validQs = testQuestions.filter(q => q.question.trim() && q.option_a.trim() && q.option_b.trim() && q.option_c.trim() && q.option_d.trim());
                    if (validQs.length === 0) {
                        showMsg('Kamida 1 ta savolni barcha variantlari bilan to\'ldiring!', true);
                        setSubmitting(false);
                        return;
                    }
                    await adminAPI.createExam({
                        course_id: targetCourseId,
                        title: formData.title || 'Sertifikat imtihoni',
                        after_lesson_order: 0,
                        time_limit: parseInt(formData.time_limit) || 1800,
                        passing_score: parseInt(formData.passing_score) || Math.min(25, validQs.length),
                        questions: validQs,
                    });
                    closeModal();
                    break;
                }
                case 'deleteCertExam': {
                    if (confirm("Sertifikat imtihonini o'chirasizmi?")) {
                        await adminAPI.deleteExam(args[0]);
                    }
                    break;
                }
                case 'sendCert': {
                    const fd = new FormData();
                    if (formData.user_id) fd.append('user_id', formData.user_id);
                    if (formData.application_id) fd.append('application_id', formData.application_id);
                    if (formData.course_id) fd.append('course_id', formData.course_id);
                    if (formData.cert_title) fd.append('title', formData.cert_title);
                    if (formData.cert_desc) fd.append('description', formData.cert_desc);
                    if (formData.file_url) fd.append('file_url', formData.file_url);
                    if (formData.pdf_url) fd.append('pdf_url', formData.pdf_url);
                    if (certImageFile) fd.append('image_file', certImageFile);
                    if (certPdfFile) fd.append('pdf_file', certPdfFile);
                    await adminAPI.sendCertificate(fd);
                    setCertImageFile(null);
                    setCertPdfFile(null);
                    closeModal();
                    break;
                }
                case 'deleteCert': await adminAPI.deleteCertificate(args[0]); break;
                case 'saveSiteSettings': {
                    const res = await adminAPI.updateSiteSettings(siteSettings);
                    if (res.data?.settings) {
                        setSiteSettings(prev => ({ ...prev, ...res.data.settings }));
                        window.dispatchEvent(new CustomEvent('siteSettingsUpdated', { detail: res.data.settings }));
                    }
                    break;
                }
            }
            showMsg('Muvaffaqiyatli!');
            setFormData({});
            clearApiCache(); // Keshni tozalash
            loadTab();
            loadSelectData();
            if (selCourse) loadLessonsForCourse(selCourse);
        } catch (err) { showMsg(err.response?.data?.detail || 'Xatolik', true); }
        setSubmitting(false);
    };

    const tabs = [
        { id: 'dashboard', icon: <LayoutDashboard size={16} />, label: 'Dashboard' },
        { id: 'students', icon: <Users size={16} />, label: t('adminStudents') },
        { id: 'payments', icon: <CreditCard size={16} />, label: t('adminPayments') },
        { id: 'content', icon: <BookOpen size={16} />, label: t('adminContent') },
        { id: 'homework', icon: <FileText size={16} />, label: t('adminHomeworks') },
        { id: 'certificates', icon: <Award size={16} />, label: t('adminCertificates') },
        { id: 'chat', icon: <MessageCircle size={16} />, label: t('adminChat') },
        { id: 'settings', icon: <Edit3 size={16} />, label: t('adminSettings') },
    ];

    const contentTabs = [
        { id: 'modules', icon: <Layers size={14} />, label: 'Modullar' },
        { id: 'courses', icon: <FolderOpen size={14} />, label: 'Kurslar' },
        { id: 'lessons', icon: <PlayCircle size={14} />, label: 'Darslar' },
        { id: 'tests', icon: <FileText size={14} />, label: 'Testlar' },
        { id: 'homeworkTab', icon: <BookOpen size={14} />, label: 'Vazifalar' },
        { id: 'certExamsTab', icon: <Award size={14} />, label: 'Sertifikat Testi (30 ta)' },
    ];

    // Cascading Selects — inline JSX (agar component qilsak, har safar qaytadan yaratiladi)
    const renderCascadingSelects = (showLesson = false) => (
        <div className="cascading-selects">
            <select className="input" value={selModule} onChange={e => { setSelModule(e.target.value); setSelCourse(''); setSelLesson(''); }}>
                <option value="">📦 Modul tanlang</option>
                {modules.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            {selModule && (
                <select className="input" value={selCourse} onChange={e => { setSelCourse(e.target.value); setSelLesson(''); }}>
                    <option value="">📚 Kurs tanlang</option>
                    {courses.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            )}
            {showLesson && selCourse && (
                <select className="input" value={selLesson} onChange={e => setSelLesson(e.target.value)}>
                    <option value="">📖 Dars tanlang</option>
                    {lessons.map(l => <option key={l.id} value={l.id}>
                        #{l.order} — {l.title} {l.course_name ? `(${l.course_name})` : ''} {l.has_test ? '✅' : ''} {l.has_homework ? '📝' : ''} {l.has_game ? '🎮' : ''}
                    </option>)}
                </select>
            )}
        </div>
    );


    return (
        <div className="admin-page container animate-fade">
            <h1 className="admin-title section-title"><LayoutDashboard size={24} /> {t('adminPanelTitle')}</h1>

            <div className="admin-tabs">
                {tabs.map(t => (
                    <button key={t.id} className={`admin-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
                        {t.icon} {t.label}
                    </button>
                ))}
            </div>

            {msg && <div className={`admin-msg ${msg.startsWith('✅') ? 'success' : 'error'}`}>{msg}</div>}

            <div className="admin-content">
                {loading && tab !== 'content' ? (
                    <div className="page-loader"><div className="branded-loader"><img src="/logo.png" alt="Turon Ta'lim" className="branded-loader-logo" /><span className="branded-loader-text">Turon Ta'lim...</span><div className="branded-loader-dots"><span></span><span></span><span></span></div></div></div>
                ) : (
                    <>
                        {/* ============ DASHBOARD ============ */}
                        {tab === 'dashboard' && data && (
                            <div className="dashboard-stats">
                                {/* Hero Stat Cards */}
                                <div className="hero-stats animate-fade">
                                    {/* O'quvchilar soni — toggle */}
                                    <div className={`hero-stat-card hero-stat-primary ${!showStudents ? 'hero-stat-hidden' : ''}`}
                                        onClick={() => setShowStudents(prev => !prev)}
                                        style={{ cursor: 'pointer' }}>
                                        <div className="hero-stat-icon"><Users size={22} /></div>
                                        <div className="hero-stat-content">
                                            {showStudents ? (
                                                <>
                                                    <span className="hero-stat-value">{data.total_students}</span>
                                                    <span className="hero-stat-label">{t('adminTotalStudents')}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="hero-stat-value">***</span>
                                                    <span className="hero-stat-label">{t('adminTotalStudents')}</span>
                                                </>
                                            )}
                                        </div>
                                        <div className="hero-stat-toggle">
                                            {showStudents ? <Eye size={14} /> : <EyeOff size={14} />}
                                        </div>
                                        <div className="hero-stat-decoration"></div>
                                    </div>

                                    {/* {t('adminApprovedPayments')} — toggle */}
                                    <div className={`hero-stat-card hero-stat-success ${!showPayments ? 'hero-stat-hidden' : ''}`}
                                        onClick={() => setShowPayments(prev => !prev)}
                                        style={{ cursor: 'pointer' }}>
                                        <div className="hero-stat-icon"><CheckCircle size={22} /></div>
                                        <div className="hero-stat-content">
                                            {showPayments ? (
                                                <>
                                                    <span className="hero-stat-value">{paymentStats?.totalPayments || data.approved_payments}</span>
                                                    <span className="hero-stat-label">{t('adminApprovedPayments')}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="hero-stat-value">***</span>
                                                    <span className="hero-stat-label">{t('adminApprovedPayments')}</span>
                                                </>
                                            )}
                                        </div>
                                        <div className="hero-stat-toggle">
                                            {showPayments ? <Eye size={14} /> : <EyeOff size={14} />}
                                        </div>
                                        <div className="hero-stat-decoration"></div>
                                    </div>

                                    {/* {t('adminPendingPayments')} — toggle */}
                                    <div className={`hero-stat-card hero-stat-warning ${!showPayments ? 'hero-stat-hidden' : ''}`}
                                        onClick={() => setShowPayments(prev => !prev)}
                                        style={{ cursor: 'pointer' }}>
                                        <div className="hero-stat-icon"><Clock size={22} /></div>
                                        <div className="hero-stat-content">
                                            {showPayments ? (
                                                <>
                                                    <span className="hero-stat-value">{paymentStats?.pendingCount || data.pending_payments}</span>
                                                    <span className="hero-stat-label">{t('adminPendingPayments')}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="hero-stat-value">***</span>
                                                    <span className="hero-stat-label">{t('adminPendingPayments')}</span>
                                                </>
                                            )}
                                        </div>
                                        <div className="hero-stat-toggle">
                                            {showPayments ? <Eye size={14} /> : <EyeOff size={14} />}
                                        </div>
                                        <div className="hero-stat-decoration"></div>
                                    </div>

                                    {/* Jami daromad — toggle */}
                                    <div className={`hero-stat-card hero-stat-info ${!showPayments ? 'hero-stat-hidden' : ''}`}
                                        onClick={() => setShowPayments(prev => !prev)}
                                        style={{ cursor: 'pointer' }}>
                                        <div className="hero-stat-icon"><DollarSign size={22} /></div>
                                        <div className="hero-stat-content">
                                            {showPayments ? (
                                                <>
                                                    <span className="hero-stat-value">{paymentStats?.totalRevenue?.toLocaleString() || '0'}</span>
                                                    <span className="hero-stat-label">{t('adminTotalRevenue')}</span>
                                                </>
                                            ) : (
                                                <>
                                                    <span className="hero-stat-value">***</span>
                                                    <span className="hero-stat-label">{t('adminTotalRevenue')}</span>
                                                </>
                                            )}
                                        </div>
                                        <div className="hero-stat-toggle">
                                            {showPayments ? <Eye size={14} /> : <EyeOff size={14} />}
                                        </div>
                                        <div className="hero-stat-decoration"></div>
                                    </div>

                                    {/* Ma'lumotlar bazasi bandligi (Neon DB) */}
                                    <div className="hero-stat-card hero-stat-accent" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
                                        <div className="hero-stat-icon" style={{ color: '#06b6d4', background: 'rgba(6, 182, 212, 0.12)' }}>
                                            <Database size={22} />
                                        </div>
                                        <div className="hero-stat-content" style={{ width: '100%' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                                                <span className="hero-stat-value" style={{ color: '#06b6d4', fontSize: '1.25rem' }}>
                                                    {data.db_size_pretty || '16 MB'}
                                                </span>
                                                <small style={{ color: 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 600 }}>
                                                    {data.db_used_percent ?? 3.1}% to'lgan
                                                </small>
                                            </div>
                                            <span className="hero-stat-label">{t('adminDbSize')}</span>
                                            <div style={{
                                                height: '6px',
                                                background: 'var(--bg-input)',
                                                borderRadius: '3px',
                                                overflow: 'hidden',
                                                marginTop: '0.4rem',
                                                width: '100%'
                                            }}>
                                                <div style={{
                                                    height: '100%',
                                                    width: `${Math.max(data.db_used_percent ?? 3.1, 2)}%`,
                                                    background: (data.db_used_percent > 85) ? 'var(--danger)' : 'linear-gradient(90deg, #06b6d4, #3b82f6)',
                                                    borderRadius: '3px',
                                                    transition: 'width 0.6s ease'
                                                }}></div>
                                            </div>
                                            <small style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: '0.25rem', display: 'block' }}>
                                                Chegara: {data.db_max_limit_mb || 512} MB dan {data.db_size_mb || 16} MB band
                                            </small>
                                        </div>
                                        <div className="hero-stat-decoration"></div>
                                    </div>
                                </div>

                                {/* Charts & Analytics Section */}
                                {paymentStats && (
                                    <>
                                        {/* Top Analytics Row: Revenue Timeline Chart + DB Gauge */}
                                        <div className="dashboard-charts-main-row animate-fade">
                                            {/* Revenue Timeline Curve Chart */}
                                            <div className="chart-card card">
                                                <div className="chart-card-header">
                                                    <div className="chart-card-title">
                                                        <Activity size={18} />
                                                        <span>{t('adminRevenueDyn')}</span>
                                                    </div>
                                                    <span className="chart-badge">{t('adminMonthlyStats')}</span>
                                                </div>
                                                <RevenueTimelineChart data={paymentStats.monthlyTimeline} showPayments={showPayments} />
                                                <div className="chart-footer-metrics">
                                                    <div className="chart-metric-item">
                                                        <span className="chart-metric-label">Shu oy daromadi:</span>
                                                        <span className="chart-metric-val">{showPayments ? `${paymentStats.monthRevenue?.toLocaleString()} so'm` : '***'}</span>
                                                    </div>
                                                    <div className="chart-metric-item">
                                                        <span className="chart-metric-label">Shu oy to'lovlari:</span>
                                                        <span className="chart-metric-val">{showPayments ? `${paymentStats.monthPayments} ta` : '***'}</span>
                                                    </div>
                                                    <div className="chart-metric-item">
                                                        <span className="chart-metric-label">Jami darslar:</span>
                                                        <span className="chart-metric-val">{data.total_lessons} ta</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Database & System Storage Gauge Card */}
                                            <div className="chart-card card db-gauge-card">
                                                <div className="chart-card-header">
                                                    <div className="chart-card-title">
                                                        <Database size={18} />
                                                        <span>{t('adminDbCapacity')}</span>
                                                    </div>
                                                    <span className="chart-badge db-badge">{t('adminLiveReport')}</span>
                                                </div>
                                                <DatabaseGaugeChart
                                                    dbUsedMb={data.db_size_mb || 16}
                                                    dbMaxMb={data.db_max_limit_mb || 512}
                                                    dbUsedPercent={data.db_used_percent ?? 3.1}
                                                    dbPretty={data.db_size_pretty || '16 MB'}
                                                />
                                            </div>
                                        </div>

                                        {/* Middle Analytics Row: Module Revenue Donut Chart + Payment Statuses */}
                                        <div className="dashboard-charts-secondary-row animate-fade">
                                            {/* Module Revenue Donut Chart */}
                                            <div className="chart-card card">
                                                <div className="chart-card-header">
                                                    <div className="chart-card-title">
                                                        <BarChart3 size={18} />
                                                        <span>{t('adminModuleShare')}</span>
                                                    </div>
                                                </div>
                                                <ModuleDonutChart
                                                    moduleStats={paymentStats.moduleStats}
                                                    totalRevenue={paymentStats.totalRevenue}
                                                    showPayments={showPayments}
                                                />
                                            </div>

                                            {/* Payment Statuses Breakdown Card */}
                                            <div className="chart-card card">
                                                <div className="chart-card-header">
                                                    <div className="chart-card-title">
                                                        <CreditCard size={18} />
                                                        <span>{t('adminPaymentDist')}</span>
                                                    </div>
                                                </div>
                                                <StatusBreakdownChart
                                                    stats={paymentStats.statusStats}
                                                    showPayments={showPayments}
                                                />

                                                {/* Recent Payments Quick List */}
                                                <div className="recent-payments-mini-section">
                                                    <div className="profit-header" style={{ marginTop: '1.25rem', marginBottom: '0.75rem' }}>
                                                        <TrendingUp size={16} />
                                                        <span style={{ fontSize: '0.85rem' }}>{t('adminRecentPayments')}</span>
                                                    </div>
                                                    {paymentStats.recentPayments.length === 0 ? (
                                                        <p className="empty-text">Hali to'lovlar yo'q</p>
                                                    ) : (
                                                        <div className="recent-list">
                                                            {paymentStats.recentPayments.slice(0, 4).map((p, i) => (
                                                                <div key={p.id} className="recent-item" style={{ animationDelay: `${i * 0.08}s` }}>
                                                                    <div className="recent-item-avatar">
                                                                        {p.user_name?.charAt(0)?.toUpperCase() || '?'}
                                                                    </div>
                                                                    <div className="recent-item-info">
                                                                        <span className="recent-item-name">{p.user_name}</span>
                                                                        <span className="recent-item-module">{p.module_name}</span>
                                                                    </div>
                                                                    <div className="recent-item-amount">
                                                                        <span className="recent-amount-value">+{showPayments ? p.amount?.toLocaleString() : '***'}</span>
                                                                        <span className="recent-amount-date">{p.created_at?.slice(0, 10)}</span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}

                        {/* ============ STUDENTS ============ */}
                        {tab === 'students' && (
                            <>
                            <div className="card" style={{ marginBottom: '1rem', padding: '1rem 1.25rem' }}>
                                <h3 style={{ marginBottom: '0.75rem', fontSize: '1rem' }}>🛡️ Yangi admin qo'shish</h3>
                                <form
                                    onSubmit={async (e) => {
                                        e.preventDefault();
                                        if (!newAdminPhone || newAdminPhone.replace(/\D/g, '').length < 9) {
                                            toast.error("Telefon raqamni to'g'ri kiriting");
                                            return;
                                        }
                                        setAddingAdmin(true);
                                        try {
                                            await adminAPI.addAdmin({ phone: newAdminPhone, full_name: newAdminName });
                                            toast.success("Yangi admin muvaffaqiyatli qo'shildi!");
                                            setNewAdminPhone('+998');
                                            setNewAdminName('');
                                        } catch (err) {
                                            toast.error(err.response?.data?.detail || "Xatolik yuz berdi");
                                        } finally {
                                            setAddingAdmin(false);
                                        }
                                    }}
                                    style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}
                                >
                                    <input
                                        type="text"
                                        className="input"
                                        placeholder="Ism (ixtiyoriy)"
                                        value={newAdminName}
                                        onChange={(e) => setNewAdminName(e.target.value)}
                                        style={{ maxWidth: '220px' }}
                                    />
                                    <input
                                        type="tel"
                                        className="input"
                                        placeholder="+998901234567"
                                        value={newAdminPhone}
                                        onChange={(e) => setNewAdminPhone(e.target.value)}
                                        required
                                        style={{ maxWidth: '200px' }}
                                    />
                                    <button type="submit" className="btn btn-primary btn-sm" disabled={addingAdmin}>
                                        {addingAdmin ? "Qo'shilmoqda..." : "+ Admin qo'shish"}
                                    </button>
                                </form>
                            </div>
                            <div className="table-wrap">
                                <table className="admin-table">
                                    <thead><tr><th>{t('admName')}</th><th>{t('admPhone')}</th><th>Status</th><th>{t('admPaid')}</th><th>{t('admDate')}</th><th>{t('admAction')}</th></tr></thead>
                                    <tbody>
                                        {Array.isArray(data) && data.map(s => (
                                            <tr key={s.id}>
                                                <td><strong>{s.full_name}</strong></td>
                                                <td>{s.phone}</td>
                                                <td><span className={`badge ${s.is_active ? 'badge-success' : 'badge-danger'}`}>{s.is_active ? 'Aktiv' : 'Bloklangan'}</span></td>
                                                <td><span className="badge badge-info">{s.paid_modules} modul</span></td>
                                                <td className="td-sm">{s.created_at?.slice(0, 10)}</td>
                                                <td>
                                                    <div className="action-btns">
                                                        <button className="btn btn-sm btn-info" onClick={() => loadStudentDetail(s.id)}>
                                                            <Eye size={14} /> {t('admDetails')}
                                                        </button>
                                                        <button className="btn btn-sm btn-secondary" onClick={() => handleAction('toggleStudent', s.id, !s.is_active)}>
                                                            {s.is_active ? '{t('admBlock')}' : '{t('admOpen')}'}
                                                        </button>
                                                        <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteStudent', s.id)}><Trash2 size={14} /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            </>
                        )}

                        {/* ============ PAYMENTS ============ */}
                        {tab === 'payments' && (
                            <div className="table-wrap">
                                <table className="admin-table">
                                    <thead><tr><th>{t('admStudent')}</th><th>{t('admModule')}</th><th>{t('admAmount')}</th><th>Status</th><th>AI</th><th>{t('admReceipt')}</th><th>{t('admAction')}</th></tr></thead>
                                    <tbody>
                                        {Array.isArray(data) && data.map(p => (
                                            <tr key={p.id}>
                                                <td>
                                                    <strong>{p.user_name}</strong><br />
                                                    <small>{p.user_phone}</small>
                                                    {p.telegram_link && (
                                                        <a href={p.telegram_link} target="_blank" rel="noopener" className="tg-link" title="Telegramda yozish">
                                                            💬 Telegram <ExternalLink size={10} />
                                                        </a>
                                                    )}
                                                </td>
                                                <td>{p.module_name}</td>
                                                <td>{p.amount?.toLocaleString()}</td>
                                                <td>
                                                    <span className={`badge ${p.status === 'approved' || p.status === 'auto_approved' ? 'badge-success' : p.status === 'pending' ? 'badge-warning' : 'badge-danger'}`}>
                                                        {p.status === 'auto_approved' ? '🤖 AI' : p.status}
                                                    </span>
                                                </td>
                                                <td className="td-sm">{p.ai_comment && <span title={p.ai_comment}>🤖 {p.ai_verified ? '✅' : '❌'}</span>}</td>
                                                <td>
                                                    {p.check_image_url && (
                                                        <button className="btn btn-sm btn-secondary" onClick={() => setCheckImageUrl(p.check_image_url)}>
                                                            <Eye size={14} /> {t('admView')}
                                                        </button>
                                                    )}
                                                </td>
                                                <td>
                                                    <div className="action-btns">
                                                        {p.status !== 'approved' && (
                                                            <button className="btn btn-sm btn-success" onClick={() => handleAction('approvePayment', p.id)}><Check size={14} /> {t('admApprove')}</button>
                                                        )}
                                                        {p.status !== 'rejected' && (
                                                            <button className="btn btn-sm btn-danger" onClick={() => handleAction('rejectPayment', p.id)}><X size={14} /> {t('admReject')}</button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* ============ CHAT ============ */}
                        {tab === 'chat' && (
                            <div className="admin-chat-section">
                                {!selectedChat ? (
                                    <div className="chat-conversations animate-fade">
                                        <h3><MessageCircle size={18} /> Suhbatlar ({conversations.length})</h3>
                                        {conversations.length === 0 && <p className="empty-text">Hali xabar yo'q</p>}
                                        {conversations.map(c => (
                                            <div key={c.student_id} className="conv-card card">
                                                <div className="conv-info" onClick={() => openChat(c.student_id)} style={{ cursor: 'pointer', flex: 1 }}>
                                                    <strong>{c.student_name}</strong>
                                                    <small>{c.student_phone}</small>
                                                    <p className="conv-last">{c.last_message}</p>
                                                </div>
                                                <div className="conv-meta">
                                                    {c.unread > 0 && <span className="unread-dot">{c.unread}</span>}
                                                    {c.telegram_link && (
                                                        <a href={c.telegram_link} target="_blank" rel="noopener noreferrer"
                                                            className="btn btn-sm btn-primary" style={{ fontSize: '0.7rem', padding: '0.3rem 0.6rem' }}
                                                            onClick={e => e.stopPropagation()}>
                                                            📱 Telegram
                                                        </a>
                                                    )}
                                                    <small>{c.last_time?.slice(0, 10)}</small>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="chat-detail">
                                        <div className="chat-detail-header">
                                            <button className="btn btn-sm btn-secondary" onClick={() => { setSelectedChat(null); setChatMessages([]); }}>
                                                <ArrowLeft size={14} /> Orqaga
                                            </button>
                                            <span className="chat-detail-name">
                                                {conversations.find(c => c.student_id === selectedChat)?.student_name}
                                                <small style={{ marginLeft: '0.5rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                                                    {conversations.find(c => c.student_id === selectedChat)?.student_phone}
                                                </small>
                                            </span>
                                            <div style={{ display: 'flex', gap: '0.35rem' }}>
                                                {conversations.find(c => c.student_id === selectedChat)?.telegram_link && (
                                                    <a href={conversations.find(c => c.student_id === selectedChat)?.telegram_link}
                                                        target="_blank" rel="noopener noreferrer"
                                                        className="btn btn-sm btn-primary" style={{ fontSize: '0.75rem' }}>
                                                        📱 TG
                                                    </a>
                                                )}
                                                <button className="btn btn-sm btn-secondary" onClick={() => openChat(selectedChat)}>
                                                    <RefreshCw size={14} />
                                                </button>
                                            </div>
                                        </div>
                                        <div className="chat-detail-messages">
                                            {chatLoading && <div className="page-loader"><div className="spinner" /></div>}
                                            {chatMessages.map(m => (
                                                <div key={m.id} className={`admin-chat-msg ${m.is_from_admin ? 'admin' : 'student'} ${m.sender_id === 0 ? 'bot' : ''}`}>
                                                    <div className="msg-label">
                                                        {m.sender_id === 0 ? '🤖 AI Bot' : m.is_from_admin ? '👨‍💼 Admin' : '👤 Student'}
                                                    </div>
                                                    <div className="msg-text">{m.message}</div>
                                                    <div className="msg-time-sm">{m.created_at?.slice(11, 16)}</div>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="chat-reply-bar">
                                            <input className="input" placeholder="Javob yozing..." value={chatReply}
                                                onChange={e => setChatReply(e.target.value)}
                                                onKeyDown={e => e.key === 'Enter' && sendReply()} />
                                            <button className="btn btn-primary" onClick={sendReply} disabled={!chatReply.trim()}>
                                                <Send size={16} />
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ============ HOMEWORK SUBMISSIONS ============ */}
                        {tab === 'homework' && (
                            <div className="table-wrap">
                                <table className="admin-table">
                                    <thead><tr><th>{t('admStudent')}</th><th>{t('admTask')}</th><th>{t('admAnswer')}</th><th>{t('admFile')}</th><th>{t('admDate')}</th><th>{t('admGrade')}</th><th>{t('admAction')}</th></tr></thead>
                                    <tbody>
                                        {Array.isArray(data) && data.map(s => (
                                            <tr key={s.id}>
                                                <td><strong>{s.user_name}</strong></td>
                                                <td>{s.homework_title}</td>
                                                <td className="td-text">
                                                    {s.answer_text ? (
                                                        <span
                                                            onClick={() => setHwPreview(s)}
                                                            style={{ cursor: 'pointer', borderBottom: '1px dashed var(--border-color)' }}
                                                            title="To'liq ko'rish uchun bosing"
                                                        >
                                                            {s.answer_text.slice(0, 150)}{s.answer_text.length > 150 ? '...' : ''}
                                                        </span>
                                                    ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                                                </td>
                                                <td>
                                                    {s.file_url ? (
                                                        <div className="action-btns">
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm btn-secondary"
                                                                onClick={() => setHwPreview(s)}
                                                                title="Sayt ichida ko'rish"
                                                            >
                                                                <Eye size={14} /> {t('admView')}
                                                            </button>
                                                            <a
                                                                href={resolveFileUrl(s.file_url)}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="btn btn-sm btn-info"
                                                                title="Yangi oynada ochish yoki yuklab olish"
                                                            >
                                                                <ExternalLink size={14} /> {t('admOpen')}
                                                            </a>
                                                        </div>
                                                    ) : s.answer_text ? (
                                                        <button
                                                            type="button"
                                                            className="btn btn-sm btn-secondary"
                                                            onClick={() => setHwPreview(s)}
                                                        >
                                                            <Eye size={14} /> Matn
                                                        </button>
                                                    ) : <span style={{ color: 'var(--text-muted)' }}>—</span>}
                                                </td>
                                                <td className="td-sm">{s.submitted_at?.slice(0, 16).replace('T', ' ')}</td>
                                                <td>{s.is_graded ? <span className="badge badge-success">{s.score}/2</span> : <span className="badge badge-warning">Kutilmoqda</span>}</td>
                                                <td>
                                                    {!s.is_graded ? (
                                                        <div className="grade-form">
                                                            <select id={`score-${s.id}`} className="input" style={{ width: '55px' }}>
                                                                <option value="0">0</option>
                                                                <option value="1">1</option>
                                                                <option value="2">2</option>
                                                            </select>
                                                            <input id={`comment-${s.id}`} className="input" placeholder="Izoh..." style={{ width: '120px' }} />
                                                            <button className="btn btn-sm btn-primary" onClick={() =>
                                                                handleAction('gradeHomework', s.id, document.getElementById(`score-${s.id}`).value, document.getElementById(`comment-${s.id}`).value || '')
                                                            }>✅ Baho</button>
                                                        </div>
                                                    ) : (
                                                        <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{s.admin_comment || '✅ {t('admGraded')}'}</span>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                        {Array.isArray(data) && data.length === 0 && (
                                            <tr><td colSpan="7" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Hali topshirilgan vazifalar yo'q</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* ============ CERTIFICATES ============ */}
                        {tab === 'certificates' && (
                            <div className="cert-section animate-fade">
                                {/* Top Actions */}
                                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                                    <button className="btn btn-primary" onClick={() => openModal('cert')}>
                                        <Plus size={16} /> Sertifikat yuborish (Ixtiyoriy o'quvchiga)
                                    </button>
                                    <button className="btn btn-secondary" onClick={() => openModal('certExam')}>
                                        <FileText size={16} /> 🎓 Sertifikat testi (30 ta savol) qo'shish
                                    </button>
                                </div>

                                {/* 1. STUDENTS WHO APPLIED / PASSED THE CERTIFICATE EXAM */}
                                <div className="card" style={{ marginBottom: '1.5rem', padding: '1.25rem' }}>
                                    <h3 style={{ marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        🏆 Sertifikatga topshirgan o'quvchilar
                                        <span className="badge badge-warning">{certApplications.filter(a => a.status === 'pending').length} ta kutilmoqda</span>
                                    </h3>
                                    <div className="table-wrap">
                                        <table className="admin-table">
                                            <thead>
                                                <tr>
                                                    <th>{t('admStudent')}</th>
                                                    <th>Kurs</th>
                                                    <th>Test natijasi</th>
                                                    <th>Holati</th>
                                                    <th>{t('admDate')}</th>
                                                    <th>Sertifikat topshirish (+)</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {certApplications.map(app => (
                                                    <tr key={app.id}>
                                                        <td>
                                                            <strong>{app.user_name}</strong><br />
                                                            <small style={{ color: 'var(--text-muted)' }}>{app.user_phone}</small>
                                                        </td>
                                                        <td><strong>{app.course_name}</strong></td>
                                                        <td>
                                                            {app.total > 0 ? (
                                                                <span className="badge badge-success">{app.score} / {app.total} (min: {app.min_required})</span>
                                                            ) : (
                                                                <span className="badge badge-info">Darslar tugallangan</span>
                                                            )}
                                                        </td>
                                                        <td>
                                                            {app.status === 'issued' ? (
                                                                <span className="badge badge-success">✅ Topshirilgan</span>
                                                            ) : (
                                                                <span className="badge badge-warning">⏳ Sertifikat kutilmoqda</span>
                                                            )}
                                                        </td>
                                                        <td className="td-sm">{app.submitted_at?.slice(0, 16).replace('T', ' ')}</td>
                                                        <td>
                                                            <div className="action-btns">
                                                                <button
                                                                    className="btn btn-sm btn-primary"
                                                                    onClick={() => openModal('cert', {
                                                                        user_id: app.user_id,
                                                                        user_name: app.user_name,
                                                                        application_id: app.id,
                                                                        course_id: app.course_id,
                                                                        cert_title: `${app.course_name} — Sertifikat`,
                                                                        cert_desc: `Muvaffaqiyatli yakunlagani uchun (${app.user_name})`,
                                                                    })}
                                                                    title="Sertifikat (Rasm va PDF) yuklash va Bot orqali yuborish"
                                                                >
                                                                    <Plus size={14} /> {app.status === 'issued' ? 'Qayta yuborish' : 'Sertifikat topshirish'}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                                {certApplications.length === 0 && (
                                                    <tr>
                                                        <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-muted)', padding: '1.5rem' }}>
                                                            Hozircha sertifikatga topshirgan o'quvchilar yo'q
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {/* 2. ALREADY ISSUED CERTIFICATES */}
                                <div className="card" style={{ padding: '1.25rem' }}>
                                    <h3 style={{ marginBottom: '0.75rem' }}>📜 Topshirilgan sertifikatlar ({Array.isArray(data) ? data.length : 0})</h3>
                                    <div className="table-wrap">
                                        <table className="admin-table">
                                            <thead><tr><th>{t('admStudent')}</th><th>Sertifikat</th><th>Rasm / PDF</th><th>{t('admDate')}</th><th>{t('admAction')}</th></tr></thead>
                                            <tbody>
                                                {Array.isArray(data) && data.map(c => (
                                                    <tr key={c.id}>
                                                        <td>
                                                            <strong>{c.user_name}</strong><br />
                                                            <small style={{ color: 'var(--text-muted)' }}>{c.user_phone}</small>
                                                        </td>
                                                        <td>{c.title}</td>
                                                        <td>
                                                            <div className="action-btns">
                                                                {c.file_url && (
                                                                    <a href={c.file_url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-secondary">
                                                                        <Eye size={14} /> Rasm
                                                                    </a>
                                                                )}
                                                                {c.pdf_url && (
                                                                    <a href={c.pdf_url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-info">
                                                                        <FileText size={14} /> PDF
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </td>
                                                        <td className="td-sm">{c.issued_at?.slice(0, 10)}</td>
                                                        <td><button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteCert', c.id)}><Trash2 size={14} /></button></td>
                                                    </tr>
                                                ))}
                                                {Array.isArray(data) && data.length === 0 && (
                                                    <tr><td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Hali sertifikat yuborilmagan</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ============ CONTENT MANAGEMENT ============ */}
                        {tab === 'content' && (
                            <div className="content-management">
                                <div className="content-tabs">
                                    {contentTabs.map(ct => (
                                        <button key={ct.id} className={`content-tab ${contentTab === ct.id ? 'active' : ''}`}
                                            onClick={() => setContentTab(ct.id)}>
                                            {ct.icon} {ct.label}
                                        </button>
                                    ))}
                                </div>

                                {/* ---- MODULES ---- */}
                                {contentTab === 'modules' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><Layers size={16} /> Modullar <span className="badge badge-info">{existingModules.length}</span></h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('module')}><Plus size={14} /> Modul</button>
                                        </div>
                                        {existingModules.map(m => (
                                            <div key={m.id} className="list-item card">
                                                {editingId === `module-${m.id}` ? (
                                                    <div className="edit-form">
                                                        <input className="input" value={editData.name || ''} onChange={e => setEditData(p => ({ ...p, name: e.target.value }))} placeholder="Nomi" />
                                                        <input className="input" type="number" value={editData.price || ''} onChange={e => setEditData(p => ({ ...p, price: parseInt(e.target.value) || 0 }))} placeholder="Narx" />
                                                        <div className="edit-actions">
                                                            <button className="btn btn-sm btn-success" onClick={() => handleAction('updateModule', m.id)}><Save size={14} /> Saqlash</button>
                                                            <button className="btn btn-sm btn-secondary" onClick={() => setEditingId(null)}><X size={14} /></button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="list-item-content">
                                                        <div className="list-item-info">
                                                            <strong>{m.name}</strong>
                                                            <span className="badge badge-info">{m.price?.toLocaleString()} so'm</span>
                                                            <span className="badge badge-accent">{m.courses?.length || 0} kurs</span>
                                                        </div>
                                                        <div className="action-btns">
                                                            <button className="btn btn-sm btn-secondary" onClick={() => { setEditingId(`module-${m.id}`); setEditData({ name: m.name, price: m.price }); }}><Edit3 size={14} /></button>
                                                            <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteModule', m.id)}><Trash2 size={14} /></button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* ---- COURSES ---- */}
                                {contentTab === 'courses' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><FolderOpen size={16} /> Kurslar <span className="badge badge-info">{existingCourses.length}</span></h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('course')}><Plus size={14} /> Kurs</button>
                                        </div>
                                        {existingCourses.map(c => (
                                            <div key={c.id} className="list-item card">
                                                {editingId === `course-${c.id}` ? (
                                                    <div className="edit-form">
                                                        <input className="input" value={editData.name || ''} onChange={e => setEditData(p => ({ ...p, name: e.target.value }))} placeholder="Nomi" />
                                                        <div className="edit-actions">
                                                            <button className="btn btn-sm btn-success" onClick={() => handleAction('updateCourse', c.id)}><Save size={14} /> Saqlash</button>
                                                            <button className="btn btn-sm btn-secondary" onClick={() => setEditingId(null)}><X size={14} /></button>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="list-item-content">
                                                        <div className="list-item-info">
                                                            <strong>{c.name}</strong>
                                                            <span className="badge badge-accent">{c.module_name}</span>
                                                        </div>
                                                        <div className="action-btns">
                                                            <button className="btn btn-sm btn-secondary" onClick={() => { setEditingId(`course-${c.id}`); setEditData({ name: c.name }); }}><Edit3 size={14} /></button>
                                                            <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteCourse', c.id)}><Trash2 size={14} /></button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* ---- LESSONS ---- */}
                                {contentTab === 'lessons' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><PlayCircle size={16} /> Darslar</h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('lesson')}><Plus size={14} /> Dars</button>
                                        </div>
                                        {renderCascadingSelects()}
                                        {selCourse && (
                                            <>
                                                <div className="list-header">
                                                    <span className="badge badge-info">{existingLessons.length} ta dars</span>
                                                    <button className="btn btn-sm btn-secondary" onClick={() => loadLessonsForCourse(selCourse)}><RefreshCw size={14} /></button>
                                                </div>
                                                {existingLessons.length === 0 && <p className="empty-text">Bu kursda hali dars yo'q</p>}
                                                {existingLessons.map(l => (
                                                    <div key={l.id} className="list-item card">
                                                        {editingId === `lesson-${l.id}` ? (
                                                            <div className="edit-form">
                                                                <input className="input" value={editData.title || ''} onChange={e => setEditData(p => ({ ...p, title: e.target.value }))} placeholder="Sarlavha" />
                                                                <input className="input" value={editData.video_url || ''} onChange={e => setEditData(p => ({ ...p, video_url: e.target.value }))} placeholder="Video URL" />
                                                                <label className="checkbox-label">
                                                                    <input type="checkbox" checked={editData.is_free || false}
                                                                        onChange={e => setEditData(p => ({ ...p, is_free: e.target.checked }))} /> Bepul
                                                                </label>
                                                                <div className="edit-actions">
                                                                    <button className="btn btn-sm btn-success" onClick={() => handleAction('updateLesson', l.id)}><Save size={14} /> Saqlash</button>
                                                                    <button className="btn btn-sm btn-secondary" onClick={() => setEditingId(null)}><X size={14} /></button>
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="list-item-content">
                                                                <div className="list-item-info">
                                                                    <span className="lesson-order">#{l.order}</span>
                                                                    <strong>{l.title}</strong>
                                                                    {l.is_free && <span className="badge badge-success">Bepul</span>}
                                                                    {l.video_url && <span className="badge badge-info">🎥</span>}
                                                                    {l.has_test && <span className="badge badge-accent">📝 Test</span>}
                                                                    {l.has_homework && <span className="badge badge-warning">📋 Vazifa</span>}
                                                                    {l.has_game && <span className="badge badge-info">🎮 O'yin</span>}
                                                                </div>
                                                                <div className="action-btns">
                                                                    <button className="btn btn-sm btn-secondary" onClick={() => {
                                                                        setEditingId(`lesson-${l.id}`);
                                                                        setEditData({ title: l.title, video_url: l.video_url || '', is_free: l.is_free });
                                                                    }}><Edit3 size={14} /></button>
                                                                    <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteLesson', l.id)}><Trash2 size={14} /></button>
                                                                </div>
                                                            </div>
                                                        )}
                                                    </div>
                                                ))}
                                            </>
                                        )}
                                    </div>
                                )}

                                {/* ---- TESTS ---- */}
                                {contentTab === 'tests' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><FileText size={16} /> Testlar</h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('test')}><Plus size={14} /> Test qo'shish</button>
                                        </div>
                                        <p className="form-hint">⚠️ Avval Modul → Kurs → Dars tanlang, keyin "Test qo'shish" tugmasini bosing</p>
                                        {renderCascadingSelects(true)}
                                        {selLesson && (() => {
                                            const les = lessons.find(l => l.id === parseInt(selLesson));
                                            return (
                                                <div className="attachments-status card">
                                                    <h4>📖 Dars: <strong>{les?.title}</strong></h4>
                                                    <div className="status-badges">
                                                        <span className={`badge ${les?.has_test ? 'badge-success' : 'badge-danger'}`}>{les?.has_test ? '✅ Test bor' : '❌ Test yo\'q'}</span>
                                                        <span className={`badge ${les?.has_homework ? 'badge-success' : 'badge-danger'}`}>{les?.has_homework ? '✅ Vazifa bor' : '❌ Vazifa yo\'q'}</span>
                                                        <span className={`badge ${les?.has_game ? 'badge-success' : 'badge-danger'}`}>{les?.has_game ? '✅ O\'yin bor' : '❌ O\'yin yo\'q'}</span>
                                                    </div>
                                                    {les?.has_test && (
                                                        <div className="action-btns" style={{ marginTop: '0.75rem' }}>
                                                            <button className="btn btn-sm btn-danger" onClick={() => {
                                                                if (confirm("Testni o'chirasizmi?")) {
                                                                    // Find the test ID — we have lesson_id, need to find test
                                                                    handleAction('deleteTestByLesson', parseInt(selLesson));
                                                                }
                                                            }}><Trash2 size={14} /> Testni o'chirish</button>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}

                                {/* ---- HOMEWORK ---- */}
                                {contentTab === 'homeworkTab' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><BookOpen size={16} /> Uy vazifalari</h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('homework')}><Plus size={14} /> Vazifa qo'shish</button>
                                        </div>
                                        <p className="form-hint">Avval Modul → Kurs → Dars tanlang</p>
                                        {renderCascadingSelects(true)}
                                        {selLesson && (() => {
                                            const les = lessons.find(l => l.id === parseInt(selLesson));
                                            return les?.has_homework ? (
                                                <div className="attachments-status card">
                                                    <h4>✅ Bu darsda vazifa bor</h4>
                                                    <div className="action-btns" style={{ marginTop: '0.5rem' }}>
                                                        <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteHomework', selLesson)}><Trash2 size={14} /> Vazifani o'chirish</button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="attachments-status card">
                                                    <h4>❌ Bu darsda vazifa yo'q — yuqoridagi tugma bilan qo'shing</h4>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}

                                {/* ---- GAMES ---- */}
                                {contentTab === 'games' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><Gamepad2 size={16} /> O'yinlar</h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('game')}><Plus size={14} /> O'yin qo'shish</button>
                                        </div>
                                        <p className="form-hint">Avval Modul → Kurs → Dars tanlang</p>
                                        {renderCascadingSelects(true)}
                                        {selLesson && (() => {
                                            const les = lessons.find(l => l.id === parseInt(selLesson));
                                            return les?.has_game ? (
                                                <div className="attachments-status card">
                                                    <h4>✅ Bu darsda o'yin bor</h4>
                                                    <div className="action-btns" style={{ marginTop: '0.5rem' }}>
                                                        <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteGame', selLesson)}><Trash2 size={14} /> O'yinni o'chirish</button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="attachments-status card">
                                                    <h4>❌ Bu darsda o'yin yo'q — yuqoridagi tugma bilan qo'shing</h4>
                                                </div>
                                            );
                                        })()}
                                    </div>
                                )}
                                {/* ---- CERTIFICATE EXAMS (30 QUESTIONS, MIN 25) ---- */}
                                {contentTab === 'certExamsTab' && (
                                    <div className="content-section animate-fade">
                                        <div className="section-header">
                                            <h3><Award size={16} /> Kurs Sertifikat Imtihonlari (masalan: 30 tadan 25 ta)</h3>
                                            <button className="btn btn-primary btn-sm" onClick={() => openModal('certExam')}>
                                                <Plus size={14} /> Sertifikat testi qo'shish
                                            </button>
                                        </div>
                                        <p className="form-hint">
                                            O'quvchi kursning barcha darslarini tugatganda unga <strong>"Sertifikatga topshirish"</strong> tugmasi chiqadi va shu yerdagi savollarni yechadi.
                                        </p>
                                        {existingExams.length === 0 ? (
                                            <p className="empty-text">Hozircha sertifikat imtihoni qo'shilmagan. Yuqoridagi "+ Sertifikat testi qo'shish" tugmasini bosing.</p>
                                        ) : (
                                            existingExams.map(ex => (
                                                <div key={ex.id} className="list-item card">
                                                    <div className="list-item-content">
                                                        <div className="list-item-info">
                                                            <strong>{ex.title}</strong>
                                                            <span className="badge badge-accent">{ex.course_name || `Kurs #${ex.course_id}`}</span>
                                                            <span className="badge badge-info">{ex.questions_count} ta savol</span>
                                                            <span className="badge badge-success">Min o'tish: {ex.passing_score} ta</span>
                                                            <span className="badge badge-warning">{Math.floor((ex.time_limit || 1800) / 60)} daqiqa</span>
                                                        </div>
                                                        <div className="action-btns">
                                                            <button className="btn btn-sm btn-danger" onClick={() => handleAction('deleteCertExam', ex.id)}>
                                                                <Trash2 size={14} /> O'chirish
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ============ SITE SETTINGS TAB ============ */}
                        {tab === 'settings' && (
                            <div className="card animate-fade" style={{ maxWidth: '800px', margin: '0 auto', padding: '1.75rem' }}>
                                <div className="section-header" style={{ marginBottom: '1.25rem' }}>
                                    <h3><Edit3 size={18} /> {t('admSiteSettingsTitle')}</h3>
                                    <button
                                        type="button"
                                        className="btn btn-primary"
                                        onClick={() => handleAction('saveSiteSettings')}
                                        disabled={submitting}
                                    >
                                        {submitting ? <Loader size={16} className="spin" /> : <><Save size={16} /> Saqlash</>}
                                    </button>
                                </div>
                                <p className="form-hint" style={{ marginBottom: '1.5rem' }}>
                                    Bu yerdagi o'zgarishlar saytning eng pastki qismida (Footer), Qoidalar va To'lov sahifalarida real vaqtda yangilanadi.
                                </p>

                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label><strong>📞 Telefon raqam (Aloqa va Footer):</strong></label>
                                        <input
                                            className="input"
                                            value={siteSettings.contact_phone || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, contact_phone: e.target.value }))}
                                            placeholder="+998 95 200 00 66"
                                        />
                                    </div>

                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label><strong>👨‍🏫 O'qituvchi / Muallif ismi:</strong></label>
                                        <input
                                            className="input"
                                            value={siteSettings.teacher_name || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, teacher_name: e.target.value }))}
                                            placeholder="Muhammaddiyor Orifjonov"
                                        />
                                    </div>

                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label><strong>🤖 Telegram Bot nomi:</strong></label>
                                        <input
                                            className="input"
                                            value={siteSettings.bot_username || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, bot_username: e.target.value }))}
                                            placeholder="@mdevsayt_bot"
                                        />
                                    </div>

                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label><strong>🏷 Platforma nomi:</strong></label>
                                        <input
                                            className="input"
                                            value={siteSettings.platform_title || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, platform_title: e.target.value }))}
                                            placeholder="Turon Ta'lim"
                                        />
                                    </div>

                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label><strong>📝 Pastki qisqa tavsif (Footer tavsifi):</strong></label>
                                        <textarea
                                            className="input"
                                            rows={2}
                                            value={siteSettings.footer_desc || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, footer_desc: e.target.value }))}
                                        />
                                    </div>

                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label><strong>© Mualliflik huquqi (Copyright):</strong></label>
                                        <input
                                            className="input"
                                            value={siteSettings.copyright_text || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, copyright_text: e.target.value }))}
                                        />
                                    </div>

                                    <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.5rem 0' }} />
                                    <h4>💳 To'lov karta ma'lumotlari (Talabalarga ko'rinadi)</h4>

                                    <div className="form-group" style={{ marginBottom: 0 }}>
                                        <label>Karta raqami</label>
                                        <input
                                            className="input"
                                            value={siteSettings.card_number || ''}
                                            onChange={e => setSiteSettings(p => ({ ...p, card_number: e.target.value }))}
                                            placeholder="5614 6819 0511 2722"
                                        />
                                    </div>

                                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
                                        <div className="form-group" style={{ marginBottom: 0 }}>
                                            <label>Karta egasi (F.I.SH)</label>
                                            <input
                                                className="input"
                                                value={siteSettings.card_holder || ''}
                                                onChange={e => setSiteSettings(p => ({ ...p, card_holder: e.target.value }))}
                                                placeholder="Orifjonov Muhammaddiyor"
                                            />
                                        </div>
                                        <div className="form-group" style={{ marginBottom: 0 }}>
                                            <label>Muddati</label>
                                            <input
                                                className="input"
                                                value={siteSettings.card_expiry || ''}
                                                onChange={e => setSiteSettings(p => ({ ...p, card_expiry: e.target.value }))}
                                                placeholder="07/30"
                                            />
                                        </div>
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                                        <button
                                            type="button"
                                            className="btn btn-primary btn-lg"
                                            onClick={() => handleAction('saveSiteSettings')}
                                            disabled={submitting}
                                        >
                                            {submitting ? <Loader size={18} className="spin" /> : <><Save size={18} /> Saqlash</>}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* ============ MODALS ============ */}

            {/* Module Modal */}
            <Modal open={modalOpen && modalType === 'module'} title="Yangi Modul" onClose={closeModal}>
                <div className="modal-form">
                    <div className="form-group"><label>Modul nomi</label><input className="input" placeholder="masalan: Dasturlash" value={formData.name || ''} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} /></div>
                    <div className="form-group"><label>Slug</label><input className="input" placeholder="masalan: dasturlash" value={formData.slug || ''} onChange={e => setFormData(p => ({ ...p, slug: e.target.value }))} /></div>
                    <div className="form-row">
                        <div className="form-group"><label>Narx (so'm)</label><input className="input" type="number" value={formData.price || ''} onChange={e => setFormData(p => ({ ...p, price: parseInt(e.target.value) || 0 }))} /></div>
                        <div className="form-group"><label>Tartib</label><input className="input" type="number" value={formData.order || ''} onChange={e => setFormData(p => ({ ...p, order: parseInt(e.target.value) || 0 }))} /></div>
                    </div>
                    <div className="form-group"><label>Tavsif</label><textarea className="input" rows={2} value={formData.description || ''} onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} /></div>
                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('createModule')} disabled={submitting}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Check size={16} /> Saqlash</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Course Modal */}
            <Modal open={modalOpen && modalType === 'course'} title="Yangi Kurs" onClose={closeModal}>
                <div className="modal-form">
                    {!selModule && <p className="form-hint" style={{ color: 'var(--danger)' }}>⚠️ Avval Modulni tanlang</p>}
                    {renderCascadingSelects()}
                    {selModule && <>
                        <div className="form-group"><label>Kurs nomi</label><input className="input" placeholder="masalan: Frontend" value={formData.name || ''} onChange={e => setFormData(p => ({ ...p, name: e.target.value }))} /></div>
                        <div className="form-group"><label>Slug</label><input className="input" placeholder="masalan: frontend" value={formData.slug || ''} onChange={e => setFormData(p => ({ ...p, slug: e.target.value }))} /></div>
                        <div className="form-group"><label>Tavsif</label><textarea className="input" rows={2} value={formData.description || ''} onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} /></div>
                    </>}
                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('createCourse')} disabled={submitting || !selModule}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Check size={16} /> Saqlash</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Lesson Modal */}
            <Modal open={modalOpen && modalType === 'lesson'} title="Yangi Dars" onClose={closeModal}>
                <div className="modal-form">
                    {!selCourse && <p className="form-hint" style={{ color: 'var(--danger)' }}>⚠️ Avval Modul va Kursni tanlang</p>}
                    {renderCascadingSelects()}
                    {selCourse && <>
                        <div className="form-group"><label>Dars sarlavhasi</label><input className="input" placeholder="masalan: HTML kirish" value={formData.title || ''} onChange={e => setFormData(p => ({ ...p, title: e.target.value }))} /></div>
                        <div className="form-group"><label>Slug</label><input className="input" placeholder="masalan: html-kirish" value={formData.slug || ''} onChange={e => setFormData(p => ({ ...p, slug: e.target.value }))} /></div>
                        <div className="form-group"><label>Video URL (YouTube embed)</label><input className="input" placeholder="https://www.youtube.com/embed/..." value={formData.video_url || ''} onChange={e => setFormData(p => ({ ...p, video_url: e.target.value }))} /></div>
                        <div className="form-row">
                            <div className="form-group"><label>Tartib raqam</label><input className="input" type="number" value={formData.order || ''} onChange={e => setFormData(p => ({ ...p, order: parseInt(e.target.value) || 0 }))} /></div>
                            <label className="checkbox-label" style={{ marginTop: 'auto' }}>
                                <input type="checkbox" checked={formData.is_free || false} onChange={e => setFormData(p => ({ ...p, is_free: e.target.checked }))} />
                                🔓 Bepul dars
                            </label>
                        </div>
                        <div className="form-group"><label>Tavsif</label><textarea className="input" rows={2} value={formData.description || ''} onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} /></div>
                    </>}
                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('createLesson')} disabled={submitting || !selCourse}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Check size={16} /> Saqlash</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Test Modal — with individual question fields like teacher project */}
            <Modal open={modalOpen && modalType === 'test'} title="Yangi Test" onClose={closeModal}>
                <div className="modal-form">
                    {!selLesson && <p className="form-hint" style={{ color: 'var(--danger)' }}>⚠️ Avval Content → Testlar tabida Modul → Kurs → Dars tanlang</p>}
                    {selLesson && <>
                        <div className="form-row">
                            <div className="form-group"><label>Test sarlavhasi</label><input className="input" value={formData.title || ''} onChange={e => setFormData(p => ({ ...p, title: e.target.value }))} /></div>
                            <div className="form-group"><label>Vaqt, soniya (ixtiyoriy, default: 420)</label><input className="input" type="number" placeholder="420" value={formData.time_limit || ''} onChange={e => setFormData(p => ({ ...p, time_limit: e.target.value }))} /></div>
                            <div className="form-group"><label>O'tish bali (ixtiyoriy, default: 7)</label><input className="input" type="number" placeholder="7" value={formData.passing_score || ''} onChange={e => setFormData(p => ({ ...p, passing_score: e.target.value }))} /></div>
                        </div>

                        <div className="questions-section">
                            <div className="section-header">
                                <h4>📝 Savollar ({testQuestions.length}/10) — aynan 10 ta bo'lishi shart</h4>
                            </div>

                            {testQuestions.map((q, i) => (
                                <div key={i} className="question-card card">
                                    <div className="question-header">
                                        <span className="q-number">{i + 1}</span>
                                    </div>
                                    <div className="form-group">
                                        <label>Savol matni</label>
                                        <textarea className="input" rows={2} value={q.question} onChange={e => updateQuestion(i, 'question', e.target.value)} placeholder="Savol..." />
                                    </div>
                                    <div className="form-row four-cols">
                                        <div className="form-group"><label>A</label><input className="input" value={q.option_a} onChange={e => updateQuestion(i, 'option_a', e.target.value)} /></div>
                                        <div className="form-group"><label>B</label><input className="input" value={q.option_b} onChange={e => updateQuestion(i, 'option_b', e.target.value)} /></div>
                                        <div className="form-group"><label>C</label><input className="input" value={q.option_c} onChange={e => updateQuestion(i, 'option_c', e.target.value)} /></div>
                                        <div className="form-group"><label>D</label><input className="input" value={q.option_d} onChange={e => updateQuestion(i, 'option_d', e.target.value)} /></div>
                                    </div>
                                    <div className="form-group" style={{ maxWidth: '150px' }}>
                                        <label>To'g'ri javob</label>
                                        <select className="input" value={q.correct_option} onChange={e => updateQuestion(i, 'correct_option', e.target.value)}>
                                            <option value="a">A</option>
                                            <option value="b">B</option>
                                            <option value="c">C</option>
                                            <option value="d">D</option>
                                        </select>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="modal-actions">
                            <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                            <button className="btn btn-primary" onClick={() => handleAction('createTest')} disabled={submitting || testQuestions.filter(q => q.question.trim()).length !== 10}>
                                {submitting ? <Loader size={16} className="spin" /> : <span><Check size={16} /> 10 ta savol bilan saqlash</span>}
                            </button>
                        </div>
                    </>}
                </div>
            </Modal>

            {/* Homework Modal */}
            <Modal open={modalOpen && modalType === 'homework'} title="Yangi Vazifa" onClose={closeModal}>
                <div className="modal-form">
                    {!selLesson && <p className="form-hint" style={{ color: 'var(--danger)' }}>⚠️ Avval Content → Vazifalar tabida Modul → Kurs → Dars tanlang</p>}
                    {selLesson && <>
                        <div className="form-group"><label>Vazifa sarlavhasi</label><input className="input" value={formData.title || ''} onChange={e => setFormData(p => ({ ...p, title: e.target.value }))} /></div>
                        <div className="form-group"><label>Tavsif / Topshiriq matni</label><textarea className="input" rows={4} value={formData.description || ''} onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} placeholder="Vazifa nima ekanligini batafsil yozing..." /></div>
                        <div className="form-group"><label>Muddat (soat)</label><input className="input" type="number" placeholder="24" value={formData.deadline_hours || ''} onChange={e => setFormData(p => ({ ...p, deadline_hours: e.target.value }))} /></div>
                    </>}
                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('createHomework')} disabled={submitting || !selLesson}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Check size={16} /> Saqlash</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Game Modal */}
            <Modal open={modalOpen && modalType === 'game'} title="Yangi O'yin" onClose={closeModal}>
                <div className="modal-form">
                    {!selLesson && <p className="form-hint" style={{ color: 'var(--danger)' }}>⚠️ Avval Content → O'yinlar tabida Modul → Kurs → Dars tanlang</p>}
                    {selLesson && <>
                        <div className="form-group"><label>O'yin sarlavhasi</label><input className="input" value={formData.title || ''} onChange={e => setFormData(p => ({ ...p, title: e.target.value }))} /></div>
                        <div className="form-group"><label>Tavsif</label><textarea className="input" rows={2} value={formData.description || ''} onChange={e => setFormData(p => ({ ...p, description: e.target.value }))} /></div>
                        <div className="form-group"><label>Topshiriq matni (task_data)</label><textarea className="input" rows={4} value={formData.task_data || ''} onChange={e => setFormData(p => ({ ...p, task_data: e.target.value }))} placeholder="O'yin topshiriq matni..." /></div>
                    </>}
                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('createGame')} disabled={submitting || !selLesson}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Check size={16} /> Saqlash</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Certificate Exam Modal (e.g. 30 questions, min 25 to pass) */}
            <Modal open={modalOpen && modalType === 'certExam'} title="🎓 Sertifikat Imtihoni (Masalan: 30 tadan 25 ta)" onClose={closeModal}>
                <div className="modal-form">
                    <div className="form-group">
                        <label>Qaysi kurs uchun?</label>
                        <select
                            className="input"
                            value={formData.course_id || ''}
                            onChange={e => setFormData(p => ({ ...p, course_id: e.target.value }))}
                        >
                            <option value="">📚 Kursni tanlang...</option>
                            {existingCourses.map(c => (
                                <option key={c.id} value={c.id}>{c.name} ({c.module_name})</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label>Imtihon nomi</label>
                            <input
                                className="input"
                                placeholder="Sertifikat imtihoni"
                                value={formData.title || ''}
                                onChange={e => setFormData(p => ({ ...p, title: e.target.value }))}
                            />
                        </div>
                        <div className="form-group">
                            <label>Kamida nechta topishi shart? (masalan: 25)</label>
                            <input
                                className="input"
                                type="number"
                                placeholder="25"
                                value={formData.passing_score ?? 25}
                                onChange={e => setFormData(p => ({ ...p, passing_score: e.target.value }))}
                            />
                        </div>
                        <div className="form-group">
                            <label>Vaqt (soniya, 1800 = 30 daqiqa)</label>
                            <input
                                className="input"
                                type="number"
                                placeholder="1800"
                                value={formData.time_limit ?? 1800}
                                onChange={e => setFormData(p => ({ ...p, time_limit: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="questions-section">
                        <div className="section-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <h4>📝 Savollar ({testQuestions.filter(q => q.question.trim()).length} / {testQuestions.length} to'ldirildi)</h4>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button type="button" className="btn btn-sm btn-secondary" onClick={addQuestion}>
                                    <Plus size={14} /> Savol qo'shish
                                </button>
                            </div>
                        </div>

                        {testQuestions.map((q, i) => (
                            <div key={i} className="question-card card">
                                <div className="question-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span className="q-number">{i + 1}-savol</span>
                                    {testQuestions.length > 1 && (
                                        <button type="button" className="btn btn-sm btn-danger" onClick={() => removeQuestion(i)}>
                                            <Trash2 size={12} />
                                        </button>
                                    )}
                                </div>
                                <div className="form-group">
                                    <label>Savol matni</label>
                                    <textarea className="input" rows={2} value={q.question} onChange={e => updateQuestion(i, 'question', e.target.value)} placeholder={`${i + 1}-savol matni...`} />
                                </div>
                                <div className="form-row four-cols">
                                    <div className="form-group"><label>A</label><input className="input" value={q.option_a} onChange={e => updateQuestion(i, 'option_a', e.target.value)} /></div>
                                    <div className="form-group"><label>B</label><input className="input" value={q.option_b} onChange={e => updateQuestion(i, 'option_b', e.target.value)} /></div>
                                    <div className="form-group"><label>C</label><input className="input" value={q.option_c} onChange={e => updateQuestion(i, 'option_c', e.target.value)} /></div>
                                    <div className="form-group"><label>D</label><input className="input" value={q.option_d} onChange={e => updateQuestion(i, 'option_d', e.target.value)} /></div>
                                </div>
                                <div className="form-group" style={{ maxWidth: '150px' }}>
                                    <label>To'g'ri javob</label>
                                    <select className="input" value={q.correct_option} onChange={e => updateQuestion(i, 'correct_option', e.target.value)}>
                                        <option value="a">A</option>
                                        <option value="b">B</option>
                                        <option value="c">C</option>
                                        <option value="d">D</option>
                                    </select>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('createCertExam')} disabled={submitting}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Check size={16} /> Saqlash</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Certificate Modal (Upload Image + PDF and send via Telegram bot) */}
            <Modal open={modalOpen && modalType === 'cert'} title={formData.user_name ? `🏆 ${formData.user_name} ga Sertifikat topshirish` : "🏆 Sertifikat yuborish"} onClose={closeModal}>
                <div className="modal-form">
                    {!formData.application_id && (
                        <div className="form-group">
                            <label>O'quvchi tanlang</label>
                            <select className="input" value={formData.user_id || ''} onChange={e => setFormData(p => ({ ...p, user_id: parseInt(e.target.value) }))}>
                                <option value="">Tanlang...</option>
                                {students.map(s => <option key={s.id} value={s.id}>{s.name} ({s.phone})</option>)}
                            </select>
                        </div>
                    )}
                    {formData.user_name && (
                        <div className="card" style={{ padding: '0.75rem 1rem', marginBottom: '0.75rem', background: 'rgba(16, 185, 129, 0.1)', border: '1px solid var(--success)' }}>
                            <strong>👤 O'quvchi:</strong> {formData.user_name}
                        </div>
                    )}
                    <div className="form-group">
                        <label>Sertifikat nomi</label>
                        <input className="input" placeholder="Masalan: Kompyuter savodxonligi — Sertifikat" value={formData.cert_title || ''} onChange={e => setFormData(p => ({ ...p, cert_title: e.target.value }))} />
                    </div>
                    <div className="form-group">
                        <label>🖼 Sertifikat Rasmi (PNG / JPG yuklash)</label>
                        <input
                            type="file"
                            accept="image/*"
                            className="input"
                            onChange={e => setCertImageFile(e.target.files?.[0] || null)}
                        />
                        {certImageFile && <small style={{ color: 'var(--success)' }}>✅ Tanlandi: {certImageFile.name}</small>}
                    </div>
                    <div className="form-group">
                        <label>📄 Sertifikat PDF fayli (PDF yuklash)</label>
                        <input
                            type="file"
                            accept=".pdf,application/pdf"
                            className="input"
                            onChange={e => setCertPdfFile(e.target.files?.[0] || null)}
                        />
                        {certPdfFile && <small style={{ color: 'var(--success)' }}>✅ Tanlandi: {certPdfFile.name}</small>}
                    </div>
                    <div className="form-group">
                        <label>Yoki tayyor havola (URL — ixtiyoriy)</label>
                        <input className="input" placeholder="https://..." value={formData.file_url || ''} onChange={e => setFormData(p => ({ ...p, file_url: e.target.value }))} />
                    </div>
                    <div className="form-group">
                        <label>Tabrik izohi (Botda ham boradi)</label>
                        <input className="input" placeholder="Kursni a'lo baholarga bitirganingiz bilan tabriklaymiz!" value={formData.cert_desc || ''} onChange={e => setFormData(p => ({ ...p, cert_desc: e.target.value }))} />
                    </div>
                    <div className="modal-actions">
                        <button className="btn btn-secondary" onClick={closeModal}>Bekor</button>
                        <button className="btn btn-primary" onClick={() => handleAction('sendCert')} disabled={submitting}>
                            {submitting ? <Loader size={16} className="spin" /> : <><Send size={16} /> Sertifikatni topshirish va Botga yuborish</>}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Check Image Modal */}
            {checkImageUrl && (
                <div className="modal-overlay" onClick={() => setCheckImageUrl(null)}>
                    <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
                        <div className="modal-header">
                            <h3>📸 To'lov cheki</h3>
                            <button className="modal-close" onClick={() => setCheckImageUrl(null)}><X size={18} /></button>
                        </div>
                        <div className="modal-body" style={{ textAlign: 'center', padding: '1rem' }}>
                            <img src={resolveFileUrl(checkImageUrl)} alt="To'lov cheki" style={{ maxWidth: '100%', maxHeight: '70vh', borderRadius: '8px' }} />
                        </div>
                    </div>
                </div>
            )}

            {/* Homework Submission Preview Modal (Text, Image, PDF, Word/Zip, or Link) */}
            {hwPreview && (
                <div className="modal-overlay" onClick={() => setHwPreview(null)}>
                    <div className="modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '720px' }}>
                        <div className="modal-header">
                            <h3>📋 Vazifa: {hwPreview.user_name} — {hwPreview.homework_title}</h3>
                            <button className="modal-close" onClick={() => setHwPreview(null)}><X size={18} /></button>
                        </div>
                        <div className="modal-body" style={{ padding: '1.25rem' }}>
                            {hwPreview.answer_text && (
                                <div className="card" style={{ padding: '1rem', marginBottom: '1rem', background: 'var(--bg-secondary, rgba(0,0,0,0.03))' }}>
                                    <strong style={{ display: 'block', marginBottom: '0.4rem' }}>📝 O'quvchi yozgan javobi:</strong>
                                    <p style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0 }}>{hwPreview.answer_text}</p>
                                </div>
                            )}

                            {hwPreview.file_url && (() => {
                                const fullUrl = resolveFileUrl(hwPreview.file_url);
                                return (
                                    <div style={{ textAlign: 'center' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                            <strong>📎 Yuborilgan fayl / havola:</strong>
                                            <a
                                                href={fullUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="btn btn-primary btn-sm"
                                                download
                                            >
                                                <ExternalLink size={14} /> Yangi oynada ochish / Yuklab olish
                                            </a>
                                        </div>

                                        {isImageFile(fullUrl) ? (
                                            <img
                                                src={fullUrl}
                                                alt="Vazifa fayli"
                                                style={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: '10px', border: '1px solid var(--border-color)' }}
                                                onError={(e) => { e.target.style.display = 'none'; }}
                                            />
                                        ) : isPdfFile(fullUrl) ? (
                                            <iframe
                                                src={fullUrl}
                                                title="Vazifa PDF"
                                                style={{ width: '100%', height: '60vh', borderRadius: '10px', border: '1px solid var(--border-color)' }}
                                            />
                                        ) : (
                                            <div className="card" style={{ padding: '1.25rem', textAlign: 'left', wordBreak: 'break-all' }}>
                                                <p style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}>
                                                    🔗 Manzil: <a href={fullUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--primary)', textDecoration: 'underline' }}>{fullUrl}</a>
                                                </p>
                                                <img
                                                    src={fullUrl}
                                                    alt=""
                                                    style={{ maxWidth: '100%', maxHeight: '50vh', borderRadius: '8px', display: 'block', margin: '0 auto' }}
                                                    onError={(e) => { e.target.style.display = 'none'; }}
                                                />
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>
            )}

            {/* Student Detail Modal */}
            <Modal open={!!studentDetail} title={`👤 ${studentDetail?.full_name || 'Talaba'}`} onClose={() => setStudentDetail(null)}>
                {studentDetailLoading ? (
                    <div className="page-loader"><div className="branded-loader"><img src="/logo.png" alt="Turon Ta'lim" className="branded-loader-logo" /><span className="branded-loader-text">Turon Ta'lim...</span><div className="branded-loader-dots"><span></span><span></span><span></span></div></div></div>
                ) : studentDetail ? (
                    <div className="student-detail-content">
                        {/* Basic Info */}
                        <div className="detail-section">
                            <h4>📋 Asosiy ma'lumotlar</h4>
                            <div className="detail-grid">
                                <div className="detail-item"><span>Ism:</span><strong>{studentDetail.full_name}</strong></div>
                                <div className="detail-item"><span>Telefon:</span><strong>{studentDetail.phone}</strong></div>
                                <div className="detail-item"><span>Status:</span><span className={`badge ${studentDetail.is_active ? 'badge-success' : 'badge-danger'}`}>{studentDetail.is_active ? 'Aktiv' : 'Bloklangan'}</span></div>
                                <div className="detail-item"><span>Ro'yxatdan o'tgan:</span><strong>{studentDetail.created_at?.slice(0, 10)}</strong></div>
                                {studentDetail.telegram_link && (
                                    <div className="detail-item"><span>Telegram:</span><a href={studentDetail.telegram_link} target="_blank" rel="noopener" className="btn btn-sm btn-info">💬 Telegram <ExternalLink size={10} /></a></div>
                                )}
                            </div>
                        </div>

                        {/* Grant Module / Unlock Course */}
                        <div className="detail-section">
                            <h4>🔓 Kurs / Modulni ochib berish</h4>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                                {modules.map(m => {
                                    const isAlreadyPaid = studentDetail.payments?.some(p => p.module_id === m.id && p.status === 'approved');
                                    return (
                                        <button
                                            key={m.id}
                                            className={`btn btn-sm ${isAlreadyPaid ? 'btn-success' : 'btn-primary'}`}
                                            disabled={submitting}
                                            onClick={() => handleAction('grantModule', studentDetail.id, m.id)}
                                        >
                                            {isAlreadyPaid ? `✅ ${m.name} (Ochiq)` : `🔓 ${m.name} ni ochish`}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Payments */}
                        <div className="detail-section">
                            <h4>💰 To'lovlar ({studentDetail.payments?.length || 0})</h4>
                            {studentDetail.payments?.length > 0 ? (
                                <table className="admin-table" style={{ fontSize: '0.85rem' }}>
                                    <thead><tr><th>{t('admModule')}</th><th>{t('admAmount')}</th><th>Status</th><th>{t('admDate')}</th></tr></thead>
                                    <tbody>
                                        {studentDetail.payments.map(p => (
                                            <tr key={p.id}>
                                                <td>{p.module_id}</td>
                                                <td>{p.amount?.toLocaleString()}</td>
                                                <td><span className={`badge ${p.status === 'approved' ? 'badge-success' : p.status === 'pending' ? 'badge-warning' : 'badge-danger'}`}>{p.status}</span></td>
                                                <td className="td-sm">{p.created_at?.slice(0, 10)}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <p className="empty-text">To'lovlar yo'q</p>}
                        </div>

                        {/* Test Results */}
                        <div className="detail-section">
                            <h4>📝 Test natijalari ({studentDetail.test_submissions?.length || 0})</h4>
                            {studentDetail.test_submissions?.length > 0 ? (
                                <table className="admin-table" style={{ fontSize: '0.85rem' }}>
                                    <thead><tr><th>Test ID</th><th>Ball</th><th>Natija</th></tr></thead>
                                    <tbody>
                                        {studentDetail.test_submissions.map(t => (
                                            <tr key={t.id}>
                                                <td>#{t.test_id}</td>
                                                <td><strong>{t.score}/{t.total}</strong></td>
                                                <td><span className={`badge ${t.passed ? 'badge-success' : 'badge-danger'}`}>{t.passed ? '✅ O\'tdi' : '❌ O\'tmadi'}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <p className="empty-text">Test topshiriqlar yo'q</p>}
                        </div>

                        {/* Homework */}
                        <div className="detail-section">
                            <h4>📋 Uyga vazifalar ({studentDetail.homework_submissions?.length || 0})</h4>
                            {studentDetail.homework_submissions?.length > 0 ? (
                                <table className="admin-table" style={{ fontSize: '0.85rem' }}>
                                    <thead><tr><th>Vazifa ID</th><th>{t('admGrade')}</th><th>Status</th></tr></thead>
                                    <tbody>
                                        {studentDetail.homework_submissions.map(h => (
                                            <tr key={h.id}>
                                                <td>#{h.homework_id}</td>
                                                <td>{h.score !== null ? <strong>{h.score}/2</strong> : '—'}</td>
                                                <td><span className={`badge ${h.is_graded ? 'badge-success' : 'badge-warning'}`}>{h.is_graded ? '✅ {t('admGraded')}' : '⏳ Kutilmoqda'}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <p className="empty-text">Vazifa topshiriqlar yo'q</p>}
                        </div>

                        {/* Lesson Progress */}
                        <div className="detail-section">
                            <h4>📊 Dars progressi ({studentDetail.lesson_progress?.length || 0})</h4>
                            {studentDetail.lesson_progress?.length > 0 ? (
                                <table className="admin-table" style={{ fontSize: '0.85rem' }}>
                                    <thead><tr><th>Dars</th><th>Video</th><th>Test</th><th>{t('admTask')}</th><th>Tugallandi</th></tr></thead>
                                    <tbody>
                                        {studentDetail.lesson_progress.map((lp, i) => (
                                            <tr key={i}>
                                                <td>#{lp.lesson_id}</td>
                                                <td>{lp.video_watched ? '✅' : '❌'}</td>
                                                <td>{lp.test_passed ? '✅' : '❌'}</td>
                                                <td>{lp.homework_submitted ? '✅' : '❌'}</td>
                                                <td><span className={`badge ${lp.is_completed ? 'badge-success' : 'badge-warning'}`}>{lp.is_completed ? '✅' : '⏳'}</span></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            ) : <p className="empty-text">Progress yo'q</p>}
                        </div>
                    </div>
                ) : null}
            </Modal>
        </div>
    );
}
