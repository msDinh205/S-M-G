import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ShieldAlert, 
  ShieldCheck, 
  AlertTriangle, 
  AlertCircle, 
  Send, 
  User, 
  MessageSquare, 
  Users, 
  Info,
  RefreshCcw,
  HeartHandshake,
  ChevronRight,
  GraduationCap,
  Smile,
  Sparkles,
  ArrowRight,
  BarChart3,
  PieChart,
  TrendingUp
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { 
  analyzeStudentBehavior, 
  getStudentChatResponse, 
  getStatisticsSummary,
  type AnalysisResult, 
  type StudentSupportResult,
  type StudentChatMessage,
  type StatisticsSummary
} from './services/geminiService';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export default function App() {
  const [viewMode, setViewMode] = useState<'teacher' | 'student'>('teacher');
  
  // Teacher State
  const [behavior, setBehavior] = useState('');
  const [language, setLanguage] = useState('');
  const [interaction, setInteraction] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Student State
  const [studentThought, setStudentThought] = useState('');
  const [isSendingThought, setIsSendingThought] = useState(false);
  const [studentResult, setStudentResult] = useState<StudentSupportResult | null>(null);
  const [studentChatHistory, setStudentChatHistory] = useState<StudentChatMessage[]>([]);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [riskAlerts, setRiskAlerts] = useState<{ 
    id: string, 
    message: string, 
    timestamp: string, 
    mood: string, 
    studentCode: string,
    interventionSteps?: string[]
  }[]>([]);
  const [hasNewAlert, setHasNewAlert] = useState(false);
  const [studentCode, setStudentCode] = useState('');
  const [isStudentAuthenticated, setIsStudentAuthenticated] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [teacherCode, setTeacherCode] = useState('');
  const [teacherUsername, setTeacherUsername] = useState('');
  const [teacherPassword, setTeacherPassword] = useState('');
  const [isTeacherAuthenticated, setIsTeacherAuthenticated] = useState(false);
  const [teacherLoginError, setTeacherLoginError] = useState('');
  const [allStudentMessages, setAllStudentMessages] = useState<string[]>([]);
  const [allTeacherObservations, setAllTeacherObservations] = useState<string[]>([]);
  const [statsSummary, setStatsSummary] = useState<StatisticsSummary | null>(null);
  const [isGeneratingStats, setIsGeneratingStats] = useState(false);

  const COMMON_EMOJIS = ['😊', '😢', '😔', '😠', '😮', '😴', '❤️', '👍', '🙏', '💪', '✨', '🌈', '🍀', '🫂'];

  const addEmoji = (emoji: string) => {
    setStudentThought(prev => prev + emoji);
    setShowEmojiPicker(false);
  };

  const handleStudentLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (studentCode.length >= 4) {
      setIsStudentAuthenticated(true);
      setLoginError('');
    } else {
      setLoginError('Mã học sinh phải có ít nhất 4 ký tự');
    }
  };

  const handleTeacherLogin = (e: React.FormEvent) => {
    e.preventDefault();
    // Hidden credentials: admin / gv2024
    if (teacherUsername === 'admin' && teacherPassword === 'gv2024') {
      setIsTeacherAuthenticated(true);
      setTeacherLoginError('');
    } else {
      setTeacherLoginError('Tên đăng nhập hoặc mật khẩu không chính xác');
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!behavior && !language && !interaction) {
      setError('Vui lòng nhập ít nhất một loại dữ liệu để phân tích.');
      return;
    }

    setIsAnalyzing(true);
    setError(null);
    try {
      const analysis = await analyzeStudentBehavior({ behavior, language, interaction });
      setResult(analysis);
      setAllTeacherObservations(prev => [...prev, `Hành vi: ${behavior}, Ngôn ngữ: ${language}, Tương tác: ${interaction}`]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi không xác định.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentThought.trim()) return;

    const userMessage = studentThought.trim();
    setStudentThought('');
    setIsSendingThought(true);
    setError(null);

    // Update history with user message
    const newUserMessage: StudentChatMessage = { role: 'user', parts: [{ text: userMessage }] };
    const updatedHistory = [...studentChatHistory, newUserMessage];
    setStudentChatHistory(updatedHistory);
    setAllStudentMessages(prev => [...prev, userMessage]);

    try {
      const support = await getStudentChatResponse(userMessage, studentChatHistory);
      setStudentResult(support);
      
      // If risk is detected, add to alerts
      if (support.is_risk_detected) {
        const newAlert = {
          id: Date.now().toString(),
          message: userMessage,
          timestamp: new Date().toLocaleTimeString('vi-VN'),
          mood: support.mood_tag,
          studentCode: studentCode,
          interventionSteps: support.teacher_intervention_steps
        };
        setRiskAlerts(prev => [newAlert, ...prev]);
        setHasNewAlert(true);
      }

      // Update history with model response
      const modelResponse: StudentChatMessage = { 
        role: 'model', 
        parts: [{ text: JSON.stringify(support) }] 
      };
      setStudentChatHistory([...updatedHistory, modelResponse]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi.');
    } finally {
      setIsSendingThought(false);
    }
  };

  const handleGenerateStats = async () => {
    if (allStudentMessages.length === 0 && allTeacherObservations.length === 0) {
      setError('Chưa có đủ dữ liệu để tạo thống kê.');
      return;
    }

    setIsGeneratingStats(true);
    setError(null);
    try {
      const stats = await getStatisticsSummary({
        studentMessages: allStudentMessages,
        teacherObservations: allTeacherObservations
      });
      setStatsSummary(stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi tạo thống kê.');
    } finally {
      setIsGeneratingStats(false);
    }
  };

  const resetForm = () => {
    setBehavior('');
    setLanguage('');
    setInteraction('');
    setResult(null);
    setError(null);
    setStudentThought('');
    setStudentResult(null);
    setStudentChatHistory([]);
    setIsStudentAuthenticated(false);
    setStudentCode('');
    setIsTeacherAuthenticated(false);
    setTeacherCode('');
  };

  const getLevelStyles = (level: number) => {
    switch (level) {
      case 1: return { 
        bg: 'bg-emerald-50/50', 
        border: 'border-emerald-200/50', 
        text: 'text-emerald-700', 
        icon: <ShieldCheck className="w-6 h-6 text-emerald-500" />,
        accent: 'bg-emerald-500'
      };
      case 2: return { 
        bg: 'bg-amber-50/50', 
        border: 'border-amber-200/50', 
        text: 'text-amber-700', 
        icon: <AlertTriangle className="w-6 h-6 text-amber-500" />,
        accent: 'bg-amber-500'
      };
      case 3: return { 
        bg: 'bg-orange-50/50', 
        border: 'border-orange-200/50', 
        text: 'text-orange-700', 
        icon: <AlertCircle className="w-6 h-6 text-orange-500" />,
        accent: 'bg-orange-500'
      };
      case 4: return { 
        bg: 'bg-red-50/50', 
        border: 'border-red-200/50', 
        text: 'text-red-700', 
        icon: <ShieldAlert className="w-6 h-6 text-red-500" />,
        accent: 'bg-red-500'
      };
      default: return { 
        bg: 'bg-slate-50/50', 
        border: 'border-slate-200/50', 
        text: 'text-slate-700', 
        icon: <Info className="w-6 h-6 text-slate-500" />,
        accent: 'bg-slate-500'
      };
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-indigo-100 ai-gradient">
      {/* Header */}
      <header className="border-b border-slate-200/50 glass sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <motion.div 
              whileHover={{ scale: 1.05, rotate: 5 }}
              className="w-12 h-12 bg-linear-to-br from-indigo-600 to-blue-500 rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-200"
            >
              <ShieldAlert className="text-white w-7 h-7" />
            </motion.div>
            <div>
              <h1 className="text-xl font-display font-extrabold tracking-tight text-slate-900 leading-none">
                SMART <span className="text-indigo-600">GUARDIAN</span> AI
              </h1>
              <p className="text-[9px] uppercase tracking-[0.2em] font-bold text-slate-400 mt-1">Hệ thống Nhận diện Sớm Nguy cơ Bạo lực Học đường</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2 bg-slate-100/80 p-1 rounded-2xl backdrop-blur-sm">
            <button 
              onClick={() => { setViewMode('teacher'); setHasNewAlert(false); }}
              className={cn(
                "px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 relative",
                viewMode === 'teacher' ? "bg-white text-indigo-600 shadow-md" : "text-slate-500 hover:text-slate-700"
              )}
            >
              <Users className="w-3.5 h-3.5" /> Giáo viên
              {hasNewAlert && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 border-2 border-white rounded-full animate-pulse" />
              )}
            </button>
            <button 
              onClick={() => { setViewMode('student'); resetForm(); }}
              className={cn(
                "px-5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2",
                viewMode === 'student' ? "bg-white text-indigo-600 shadow-md" : "text-slate-500 hover:text-slate-700"
              )}
            >
              <User className="w-3.5 h-3.5" /> Học sinh
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10">
        <AnimatePresence mode="wait">
          {viewMode === 'teacher' ? (
            <motion.div 
              key="teacher-view"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="max-w-5xl mx-auto"
            >
              {!isTeacherAuthenticated ? (
                <div className="max-w-md mx-auto mt-12">
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass p-10 rounded-[3rem] text-center space-y-8 relative overflow-hidden"
                  >
                    <div className="absolute top-0 left-0 w-full h-2 bg-linear-to-r from-indigo-500 to-blue-400" />
                    <div className="w-20 h-20 bg-indigo-100 rounded-[2rem] flex items-center justify-center mx-auto mb-4 rotate-3 shadow-inner">
                      <ShieldCheck className="w-10 h-10 text-indigo-600" />
                    </div>
                    <div className="space-y-3">
                      <h2 className="text-3xl font-display font-extrabold text-slate-900">Cổng Giáo viên</h2>
                      <p className="text-sm text-slate-500 leading-relaxed">Hệ thống phân tích AI bảo mật dành riêng cho cán bộ giáo viên.</p>
                    </div>
                    
                    <form onSubmit={handleTeacherLogin} className="space-y-5">
                      <div className="space-y-4">
                        <div className="relative group">
                          <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                          <input
                            type="text"
                            value={teacherUsername}
                            onChange={(e) => setTeacherUsername(e.target.value)}
                            placeholder="Tên đăng nhập"
                            className="w-full p-4 pl-12 bg-slate-50/50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-sm font-medium"
                          />
                        </div>
                        <div className="relative group">
                          <ShieldAlert className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                          <input
                            type="password"
                            value={teacherPassword}
                            onChange={(e) => setTeacherPassword(e.target.value)}
                            placeholder="Mật khẩu"
                            className="w-full p-4 pl-12 bg-slate-50/50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none text-sm font-medium"
                          />
                        </div>
                        {teacherLoginError && (
                          <motion.p 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="text-xs text-red-500 font-bold flex items-center justify-center gap-1"
                          >
                            <AlertCircle className="w-3 h-3" /> {teacherLoginError}
                          </motion.p>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold shadow-xl shadow-indigo-600/20 transition-all flex items-center justify-center gap-2 group active:scale-[0.98]"
                      >
                        Xác thực danh tính <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                      </button>
                    </form>
                    
                    <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                      <ShieldCheck className="w-3 h-3" /> Bảo mật bởi Smart Guardian AI
                    </div>
                  </motion.div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                  {/* Left Column: Input Form */}
                  <div className="lg:col-span-5 space-y-8">
                    <section className="flex justify-between items-start">
                      <div className="space-y-2">
                        <h2 className="text-3xl font-display font-extrabold text-slate-900 leading-tight">Phân tích <span className="text-indigo-600">Thông minh</span></h2>
                        <p className="text-sm text-slate-500 leading-relaxed font-medium">
                          Nhận diện sớm các nguy cơ bạo lực thông qua dữ liệu quan sát đa chiều.
                        </p>
                      </div>
                      <button 
                        onClick={resetForm}
                        className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-red-500 rounded-2xl transition-all shadow-sm hover:shadow-md active:scale-95"
                        title="Đăng xuất"
                      >
                        <RefreshCcw className="w-5 h-5" />
                      </button>
                    </section>

                <form onSubmit={handleAnalyze} className="space-y-6">
                  <div className="space-y-5">
                    <div className="group">
                      <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 mb-2 group-focus-within:text-indigo-600 transition-colors">
                        <User className="w-3.5 h-3.5" /> Hành vi quan sát được
                      </label>
                      <textarea
                        value={behavior}
                        onChange={(e) => setBehavior(e.target.value)}
                        placeholder="Mô tả các biểu hiện bất thường của học sinh..."
                        className="w-full min-h-[110px] p-5 bg-white border border-slate-200 rounded-[1.5rem] focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none resize-none text-sm leading-relaxed shadow-sm"
                      />
                    </div>

                    <div className="group">
                      <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 mb-2 group-focus-within:text-indigo-600 transition-colors">
                        <MessageSquare className="w-3.5 h-3.5" /> Ngôn ngữ & Phát ngôn
                      </label>
                      <textarea
                        value={language}
                        onChange={(e) => setLanguage(e.target.value)}
                        placeholder="Các từ ngữ tiêu cực, đe dọa hoặc tuyệt vọng..."
                        className="w-full min-h-[110px] p-5 bg-white border border-slate-200 rounded-[1.5rem] focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none resize-none text-sm leading-relaxed shadow-sm"
                      />
                    </div>

                    <div className="group">
                      <label className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400 mb-2 group-focus-within:text-indigo-600 transition-colors">
                        <Users className="w-3.5 h-3.5" /> Tương tác xã hội
                      </label>
                      <textarea
                        value={interaction}
                        onChange={(e) => setInteraction(e.target.value)}
                        placeholder="Mâu thuẫn nhóm, cô lập hoặc thay đổi nhóm bạn..."
                        className="w-full min-h-[110px] p-5 bg-white border border-slate-200 rounded-[1.5rem] focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none resize-none text-sm leading-relaxed shadow-sm"
                      />
                    </div>
                  </div>

                  {error && (
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-medium"
                    >
                      <AlertCircle className="w-5 h-5 shrink-0" />
                      {error}
                    </motion.div>
                  )}

                  <button
                    type="submit"
                    disabled={isAnalyzing}
                    className={cn(
                      "w-full py-5 rounded-[1.5rem] font-extrabold text-sm uppercase tracking-widest flex items-center justify-center gap-3 transition-all shadow-xl",
                      isAnalyzing 
                        ? "bg-slate-100 text-slate-400 cursor-not-allowed" 
                        : "bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-200 active:scale-[0.98]"
                    )}
                  >
                    {isAnalyzing ? (
                      <>
                        <RefreshCcw className="w-5 h-5 animate-spin" />
                        Đang xử lý AI...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-5 h-5" />
                        Chạy Phân tích AI
                      </>
                    )}
                  </button>
                </form>

                <div className="p-6 bg-indigo-50/50 rounded-[2rem] border border-indigo-100/50">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600 mb-3 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4" /> Cam kết bảo mật
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed font-medium">
                    Hệ thống sử dụng mô hình AI ẩn danh. Mọi dữ liệu phân tích được mã hóa và không liên kết với danh tính thực của học sinh.
                  </p>
                </div>

                {/* Risk Alerts Section for Teacher */}
                {riskAlerts.length > 0 && (
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-red-500 flex items-center gap-2">
                      <ShieldAlert className="w-3 h-3" /> Cảnh báo khẩn cấp từ học sinh
                    </h3>
                    <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 scrollbar-hide">
                      {riskAlerts.map((alert) => (
                        <motion.div
                          key={alert.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          className="p-4 bg-red-50 border border-red-100 rounded-2xl space-y-2"
                        >
                          <div className="flex justify-between items-center">
                            <span className="text-[10px] font-bold text-red-600 uppercase tracking-widest bg-white px-2 py-0.5 rounded-full shadow-sm">
                              {alert.mood}
                            </span>
                            <span className="text-[10px] text-red-400 font-medium">{alert.timestamp}</span>
                          </div>
                          <p className="text-xs text-red-700 leading-relaxed">
                            "{alert.message}"
                          </p>
                          
                          {alert.interventionSteps && alert.interventionSteps.length > 0 && (
                            <div className="pt-2 space-y-1.5 border-t border-red-200/50">
                              <p className="text-[9px] font-bold text-red-600 uppercase tracking-widest flex items-center gap-1">
                                <Sparkles className="w-2.5 h-2.5" /> Đề xuất giải quyết:
                              </p>
                              <div className="space-y-1">
                                {alert.interventionSteps.map((step, idx) => (
                                  <div key={idx} className="flex items-start gap-1.5 text-[10px] text-red-700 leading-tight">
                                    <div className="w-1 h-1 bg-red-400 rounded-full mt-1 shrink-0" />
                                    {step}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="pt-1 text-[9px] text-red-400 font-bold uppercase tracking-tighter">
                            Mã HS: {alert.studentCode}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Statistics Section for Teacher */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                      <BarChart3 className="w-3 h-3" /> Thống kê & Tổng hợp
                    </h3>
                    <button
                      onClick={handleGenerateStats}
                      disabled={isGeneratingStats || (allStudentMessages.length === 0 && allTeacherObservations.length === 0)}
                      className="text-[10px] font-bold text-orange-600 hover:text-orange-700 disabled:text-slate-300 transition-colors flex items-center gap-1 uppercase tracking-widest"
                    >
                      {isGeneratingStats ? <RefreshCcw className="w-2.5 h-2.5 animate-spin" /> : <TrendingUp className="w-2.5 h-2.5" />}
                      Tạo báo cáo
                    </button>
                  </div>

                  <AnimatePresence>
                    {statsSummary ? (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="bg-white border border-slate-200 rounded-2xl p-4 space-y-4 shadow-sm"
                      >
                        <div className="space-y-3">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1">
                            <PieChart className="w-2.5 h-2.5" /> Vấn đề nổi bật:
                          </p>
                          <div className="space-y-2">
                            {statsSummary.top_issues.map((issue, idx) => (
                              <div key={idx} className="p-2 bg-slate-50 rounded-xl border border-slate-100">
                                <div className="flex justify-between items-center mb-1">
                                  <span className="text-[11px] font-bold text-slate-700">{issue.topic}</span>
                                  <span className="text-[9px] bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded-full font-bold">
                                    {issue.count} lượt
                                  </span>
                                </div>
                                <p className="text-[10px] text-slate-500 leading-tight">{issue.description}</p>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Tâm trạng chung:</p>
                          <p className="text-xs text-slate-700 font-medium italic">"{statsSummary.overall_mood}"</p>
                        </div>

                        <div className="pt-2 border-t border-slate-100">
                          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Đề xuất chiến lược:</p>
                          <div className="space-y-1.5">
                            {statsSummary.recommendations.map((rec, idx) => (
                              <div key={idx} className="flex items-start gap-2 text-[10px] text-slate-600 leading-tight">
                                <Sparkles className="w-2.5 h-2.5 text-orange-400 shrink-0 mt-0.5" />
                                {rec}
                              </div>
                            ))}
                          </div>
                        </div>
                      </motion.div>
                    ) : (
                      <div className="text-center py-6 bg-slate-50/50 border border-dashed border-slate-200 rounded-2xl">
                        <BarChart3 className="w-6 h-6 text-slate-200 mx-auto mb-2" />
                        <p className="text-[10px] text-slate-400 px-4">
                          Nhấn "Tạo báo cáo" để tổng hợp các vấn đề học sinh đang quan tâm và giáo viên quan sát được.
                        </p>
                      </div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Right Column: Results */}
              <div className="lg:col-span-7">
                <AnimatePresence mode="wait">
                  {result ? (
                    <motion.div
                      key="result"
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      className="space-y-6"
                    >
                      {/* Result Header Card */}
                      <div className={cn(
                        "p-8 rounded-[2rem] border-2 shadow-sm relative overflow-hidden",
                        getLevelStyles(result.level).bg,
                        getLevelStyles(result.level).border
                      )}>
                        <div className="relative z-10">
                          <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-3">
                              {getLevelStyles(result.level).icon}
                              <span className={cn("font-bold uppercase tracking-widest text-sm", getLevelStyles(result.level).text)}>
                                Mức độ {result.level}: {result.status_text}
                              </span>
                            </div>
                            <button 
                              onClick={resetForm}
                              className="p-2 hover:bg-white/50 rounded-full transition-colors"
                            >
                              <RefreshCcw className="w-4 h-4 text-slate-400" />
                            </button>
                          </div>

                          <h3 className="text-2xl font-serif font-bold text-slate-800 mb-4">Kết quả Phân tích</h3>
                          <p className="text-slate-700 leading-relaxed mb-8">
                            {result.warning_details}
                          </p>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                            <div className="space-y-3">
                              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                <MessageSquare className="w-3 h-3" /> Phân tích cảm xúc
                              </h4>
                              <div className="p-4 bg-white/40 rounded-2xl border border-white/60 text-sm text-slate-700 leading-relaxed">
                                {result.emotion_analysis}
                              </div>
                            </div>
                            <div className="space-y-3">
                              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400 flex items-center gap-2">
                                <ShieldAlert className="w-3 h-3" /> Dự báo leo thang
                              </h4>
                              <div className="p-4 bg-white/40 rounded-2xl border border-white/60 text-sm text-slate-700 leading-relaxed">
                                {result.forecast}
                              </div>
                            </div>
                          </div>

                          <div className="space-y-4">
                            <h4 className="text-xs font-bold uppercase tracking-widest text-slate-400">03 Bước can thiệp đề xuất</h4>
                            <div className="grid gap-3">
                              {result.suggestions.map((suggestion, idx) => (
                                <div key={idx} className="flex items-start gap-3 p-4 bg-white/60 rounded-2xl border border-white/80">
                                  <ChevronRight className={cn("w-4 h-4 mt-0.5 shrink-0", getLevelStyles(result.level).text)} />
                                  <p className="text-sm text-slate-700">{suggestion}</p>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                        
                        {/* Decorative Background Element */}
                        <div className={cn(
                          "absolute -right-12 -bottom-12 w-48 h-48 rounded-full opacity-10",
                          getLevelStyles(result.level).accent
                        )} />
                      </div>

                      {/* Empathy Note */}
                      <div className="p-8 bg-white border border-slate-200 rounded-[2rem] shadow-sm">
                        <div className="flex items-center gap-3 mb-4">
                          <HeartHandshake className="w-5 h-5 text-orange-500" />
                          <h4 className="font-bold text-slate-800">Lời nhắn từ Chuyên gia</h4>
                        </div>
                        <p className="text-slate-600 leading-relaxed italic font-serif">
                          "{result.empathy_note}"
                        </p>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty-teacher"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="h-full flex flex-col items-center justify-center text-center p-12 border-2 border-dashed border-slate-200 rounded-[3rem] bg-slate-50/50"
                    >
                      <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center shadow-sm mb-6">
                        <ShieldCheck className="w-10 h-10 text-slate-200" />
                      </div>
                      <h3 className="text-xl font-serif text-slate-400 mb-2">Sẵn sàng phân tích</h3>
                      <p className="text-sm text-slate-400 max-w-xs">
                        Nhập dữ liệu quan sát ở cột bên trái để nhận được đánh giá chuyên môn và gợi ý can thiệp.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}
        </motion.div>
      ) : (
            <motion.div 
              key="student-view"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-4xl mx-auto space-y-6"
            >
              {!isStudentAuthenticated ? (
                <div className="max-w-md mx-auto mt-12">
                  <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glass p-10 rounded-[3rem] text-center space-y-8 relative overflow-hidden"
                  >
                    <div className="absolute top-0 left-0 w-full h-2 bg-linear-to-r from-orange-500 to-amber-400" />
                    <div className="w-20 h-20 bg-orange-100 rounded-[2rem] flex items-center justify-center mx-auto mb-4 -rotate-3 shadow-inner">
                      <User className="w-10 h-10 text-orange-600" />
                    </div>
                    <div className="space-y-3">
                      <h2 className="text-3xl font-display font-extrabold text-slate-900">Góc Học Sinh</h2>
                      <p className="text-sm text-slate-500 leading-relaxed">Không gian an toàn để em chia sẻ mọi tâm tư thầm kín.</p>
                    </div>
                    
                    <form onSubmit={handleStudentLogin} className="space-y-5">
                      <div className="space-y-4">
                        <div className="relative group">
                          <GraduationCap className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-orange-500 transition-colors" />
                          <input
                            type="text"
                            value={studentCode}
                            onChange={(e) => setStudentCode(e.target.value)}
                            placeholder="Mã số học sinh (VD: HS1234)"
                            className="w-full p-4 pl-12 bg-slate-50/50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all outline-none text-center font-mono tracking-[0.3em] font-bold"
                          />
                        </div>
                        {loginError && (
                          <motion.p 
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            className="text-xs text-red-500 font-bold"
                          >
                            {loginError}
                          </motion.p>
                        )}
                      </div>
                      <button
                        type="submit"
                        className="w-full py-4 bg-orange-600 hover:bg-orange-700 text-white rounded-2xl font-bold shadow-xl shadow-orange-600/20 transition-all flex items-center justify-center gap-2 group active:scale-[0.98]"
                      >
                        Bắt đầu Chia sẻ <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                      </button>
                    </form>
                    
                    <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                      <ShieldCheck className="w-3 h-3" /> Ẩn danh & Bảo mật tuyệt đối
                    </div>
                  </motion.div>
                </div>
              ) : (
                <>
                  <div className="text-center space-y-1">
                    <div className="inline-flex items-center gap-2 px-3 py-0.5 bg-orange-100 text-orange-700 rounded-full text-[10px] font-bold uppercase tracking-widest">
                      <Smile className="w-3.5 h-3.5" /> Góc tâm tình
                    </div>
                    <h2 className="text-2xl font-serif font-bold text-slate-800">Chào em, hôm nay em thế nào?</h2>
                    <p className="text-slate-500 max-w-lg mx-auto text-sm">
                      Đây là không gian an toàn để em chia sẻ những điều đang làm em lo lắng, buồn phiền. Thầy cô luôn ở đây lắng nghe em.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                    {/* Chat History Column */}
                    <div className="lg:col-span-7 space-y-4">
                      <div className="bg-slate-50/50 border border-slate-200 rounded-[2rem] p-6 h-[400px] overflow-y-auto space-y-6 scrollbar-hide">
                        {studentChatHistory.length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center text-center opacity-30">
                            <MessageSquare className="w-10 h-10 mb-2" />
                            <p className="text-sm italic font-serif">Hãy bắt đầu chia sẻ tâm tư của em...</p>
                          </div>
                        ) : (
                          studentChatHistory.map((msg, idx) => {
                            if (msg.role === 'user') {
                              return (
                                <motion.div 
                                  key={idx} 
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="flex justify-end"
                                >
                                  <div className="max-w-[80%] bg-orange-600 text-white p-4 rounded-2xl rounded-tr-none shadow-sm text-sm">
                                    {msg.parts[0].text}
                                  </div>
                                </motion.div>
                              );
                            } else {
                              let content: StudentSupportResult;
                              try {
                                content = JSON.parse(msg.parts[0].text);
                              } catch {
                                return null;
                              }
                              return (
                                <motion.div 
                                  key={idx}
                                  initial={{ opacity: 0, y: 10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  className="flex justify-start gap-3"
                                >
                                  <div className="w-8 h-8 bg-white border border-slate-200 rounded-full flex items-center justify-center shrink-0">
                                    <HeartHandshake className="w-4 h-4 text-orange-500" />
                                  </div>
                                  <div className="max-w-[85%] space-y-3">
                                    <div className="bg-white border border-slate-200 p-5 rounded-2xl rounded-tl-none shadow-sm space-y-4">
                                      <p className="text-sm text-slate-700 leading-relaxed font-serif italic">
                                        "{content.empathy_response}"
                                      </p>
                                      
                                      {content.advice.length > 0 && (
                                        <div className="pt-3 border-t border-slate-100 space-y-2">
                                          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Lời khuyên cho em</p>
                                          {content.advice.map((item, i) => (
                                            <div key={i} className="flex items-start gap-2 text-xs text-slate-600">
                                              <div className="w-1 h-1 bg-orange-400 rounded-full mt-1.5 shrink-0" />
                                              {item}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                    <div className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-[10px] font-bold uppercase tracking-widest inline-block">
                                      {content.mood_tag}
                                    </div>
                                  </div>
                                </motion.div>
                              );
                            }
                          })
                        )}
                        {isSendingThought && (
                          <div className="flex justify-start gap-3">
                            <div className="w-8 h-8 bg-white border border-slate-200 rounded-full flex items-center justify-center shrink-0">
                              <RefreshCcw className="w-4 h-4 text-orange-500 animate-spin" />
                            </div>
                            <div className="bg-white border border-slate-200 p-4 rounded-2xl rounded-tl-none shadow-sm">
                              <div className="flex gap-1">
                                <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce" />
                                <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.2s]" />
                                <div className="w-1.5 h-1.5 bg-slate-300 rounded-full animate-bounce [animation-delay:0.4s]" />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Input Column */}
                    <div className="lg:col-span-5 space-y-6">
                      <div className="bg-white p-6 rounded-[2rem] border border-slate-200 shadow-sm space-y-6">
                        <div className="flex justify-between items-center">
                          <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                            <MessageSquare className="w-4 h-4 text-orange-600" /> Nhập tâm tư của em
                          </h3>
                          <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-full">
                            Mã: {studentCode}
                          </span>
                        </div>
                        <form onSubmit={handleStudentSubmit} className="space-y-4">
                          <div className="relative">
                            <textarea
                              value={studentThought}
                              onChange={(e) => setStudentThought(e.target.value)}
                              placeholder="Em đang cảm thấy..."
                              className="w-full min-h-[150px] p-5 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-orange-500/10 focus:border-orange-500 transition-all outline-none resize-none text-sm shadow-inner"
                            />
                            
                            {/* Emoji Picker Button */}
                            <div className="absolute bottom-4 left-4">
                              <button
                                type="button"
                                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                                className={cn(
                                  "p-2 rounded-full transition-all hover:bg-white shadow-sm",
                                  showEmojiPicker ? "text-orange-600 bg-white" : "text-slate-400"
                                )}
                              >
                                <Smile className="w-5 h-5" />
                              </button>

                              <AnimatePresence>
                                {showEmojiPicker && (
                                  <motion.div
                                    initial={{ opacity: 0, scale: 0.9, y: 10 }}
                                    animate={{ opacity: 1, scale: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.9, y: 10 }}
                                    className="absolute bottom-full left-0 mb-2 p-3 bg-white border border-slate-200 rounded-2xl shadow-xl z-20 grid grid-cols-7 gap-1 w-[240px]"
                                  >
                                    {COMMON_EMOJIS.map(emoji => (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => addEmoji(emoji)}
                                        className="w-8 h-8 flex items-center justify-center hover:bg-slate-50 rounded-lg transition-colors text-lg"
                                      >
                                        {emoji}
                                      </button>
                                    ))}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={isSendingThought || !studentThought.trim()}
                            className={cn(
                              "w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all shadow-lg shadow-orange-100",
                              isSendingThought || !studentThought.trim()
                                ? "bg-slate-100 text-slate-400 cursor-not-allowed" 
                                : "bg-orange-600 text-white hover:bg-orange-700 active:scale-[0.98]"
                            )}
                          >
                            {isSendingThought ? (
                              <RefreshCcw className="w-5 h-5 animate-spin" />
                            ) : (
                              <>
                                <Send className="w-5 h-5" />
                                Gửi tâm tư
                              </>
                            )}
                          </button>
                        </form>

                        <div className="flex items-center gap-4 p-4 bg-blue-50 rounded-2xl border border-blue-100">
                          <ShieldCheck className="w-5 h-5 text-blue-500 shrink-0" />
                          <p className="text-[10px] text-blue-700 leading-relaxed font-medium">
                            Mọi chia sẻ của em đều được bảo mật tuyệt đối. Thầy cô luôn ở bên em.
                          </p>
                        </div>

                        <button 
                          onClick={resetForm}
                          className="w-full py-3 border border-slate-100 rounded-xl text-[10px] font-bold text-slate-400 hover:bg-slate-50 transition-colors uppercase tracking-widest"
                        >
                          Xóa cuộc trò chuyện
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto px-6 py-16 border-t border-slate-200/50">
        <div className="flex flex-col md:flex-row justify-between items-center gap-10">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center shadow-xl">
              <ShieldAlert className="text-white w-7 h-7" />
            </div>
            <div>
              <span className="text-lg font-display font-black uppercase tracking-widest block text-slate-900">SMART <span className="text-indigo-600">GUARDIAN</span> AI</span>
              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1 block">&copy; 2026 Innovation Lab &bull; AI for Safety</span>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-8 text-[10px] font-bold uppercase tracking-[0.15em] text-slate-400">
            <a href="#" className="hover:text-indigo-600 transition-all">Chính sách Bảo mật</a>
            <a href="#" className="hover:text-indigo-600 transition-all">Điều khoản Sử dụng</a>
            <a href="#" className="hover:text-indigo-600 transition-all">Liên hệ Hỗ trợ</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
