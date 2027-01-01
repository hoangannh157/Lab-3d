import {
  Atom,
  CheckCircle2,
  Clock,
  Copy,
  FlaskConical,
  LogIn,
  Medal,
  Play,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type ArenaChallenge,
  type ArenaLeaderboardEntry,
  type ArenaRoom,
  createArenaRoom,
  fetchArenaChallenges,
  fetchArenaLeaderboard,
  fetchArenaRoom,
} from '../../services/api';

interface ArenaPanelProps {
  activeRoom: ArenaRoom | null;
  playerAlias: string;
  onStartStudentChallenge: (room: ArenaRoom, alias: string, challengeIndex: number) => void;
  onRoomCreated: (room: ArenaRoom) => void;
}

const FALLBACK_CHALLENGES: ArenaChallenge[] = [
  {
    id: 'chem_1_precipitate',
    subject: 'chemistry',
    grade: 8,
    code: 'Hóa 1',
    titleVi: 'Pha chế kết tủa xanh lam không sinh khí',
    missionVi: 'Tạo kết tủa keo xanh lam Cu(OH)2 lắng xuống đáy mà KHÔNG có bọt khí thoát ra.',
    hintVi: 'Kết hợp dung dịch copper(II) sulfate và sodium hydroxide.',
    sgkRef: 'KHTN 8 - KNTT, tr. 53',
    targetSummaryVi: 'CuSO4 + 2NaOH -> Cu(OH)2↓ + Na2SO4',
  },
  {
    id: 'chem_2_everyday_co2',
    subject: 'chemistry',
    grade: 8,
    code: 'Hóa 2',
    titleVi: 'Tạo khí CO₂ từ vật phẩm đời thường',
    missionVi: 'Tạo phản ứng hóa học sủi bọt khí CO₂ từ 2 vật phẩm đời thường.',
    hintVi: 'Baking Soda + Giấm ăn.',
    sgkRef: 'KHTN 8 - KNTT, tr. 51',
    targetSummaryVi: 'NaHCO₃ + CH₃COOH -> CH₃COONa + H₂O + CO₂↑',
  },
  {
    id: 'chem_3_detective_ph',
    subject: 'chemistry',
    grade: 8,
    code: 'Hóa 3',
    titleVi: 'Thám tử hóa học: Nhận biết lọ mất nhãn',
    missionVi: 'Nhận biết HCl, NaOH, NaCl bằng giấy quỳ tím hoặc phenolphthalein.',
    hintVi: 'Acid hóa đỏ, base hóa xanh/hồng, muối trung tính không đổi màu.',
    sgkRef: 'KHTN 8 - KNTT, tr. 40–44',
    targetSummaryVi: 'Phân biệt đúng 3 lọ HCl, NaOH, NaCl',
  },
  {
    id: 'chem_4_silver_mirror',
    subject: 'chemistry',
    grade: 9,
    code: 'Hóa 4',
    titleVi: 'Phản ứng tráng bạc chuẩn điều kiện nhiệt',
    missionVi: 'Tráng bạc Glucose bằng đúng thuốc thử Tollens (AgNO3/NH3) + bật đèn cồn.',
    hintVi: 'Chọn Glucose + Tollens và bật đèn cồn.',
    sgkRef: 'KHTN 9 - KNTT, tr. 132',
    targetSummaryVi: 'C6H12O6 + Tollens (t°) -> 2Ag↓',
  },
  {
    id: 'phys_1_spring_target',
    subject: 'physics',
    physicsLabId: 'spring_dynamometer',
    grade: 6,
    code: 'Lý 1',
    titleVi: 'Treo quả nặng đạt đúng trọng lượng 3.0 N',
    missionVi: 'Treo quả nặng đạt P = 3.0 N mà không vượt GHĐ 5.0 N.',
    hintVi: 'Tổng khối lượng 300 g (200 g + 100 g).',
    sgkRef: 'KHTN 6 - KNTT, tr. 148, 155',
    targetSummaryVi: 'P = 3.0 N, không vượt GHĐ',
  },
  {
    id: 'phys_2_reflection_45',
    subject: 'physics',
    physicsLabId: 'light_reflection',
    grade: 7,
    code: 'Lý 2',
    titleVi: "Chỉnh đèn laser đạt góc phản xạ i'\u00A0=\u00A045°",
    missionVi: "Chỉnh góc đèn chiếu laser để góc phản xạ đạt đúng i'\u00A0=\u00A045°.",
    hintVi: "Áp dụng i' = i.",
    sgkRef: 'KHTN 7 - KNTT, tr. 79, 82',
    targetSummaryVi: "i = i' = 45°",
  },
  {
    id: 'phys_3_archimedes_mystery',
    subject: 'physics',
    physicsLabId: 'density_archimedes',
    grade: 8,
    code: 'Lý 3',
    titleVi: 'Truy tìm khối lượng riêng vật bí ẩn X',
    missionVi: 'Cân & nhúng Vật bí ẩn X vào bình chia độ để tìm D = m/V.',
    hintVi: 'm = 152 g, V = 80 cm³ => D = 1900 kg/m³.',
    sgkRef: 'KHTN 8 - KNTT, tr. 59–61, 74',
    targetSummaryVi: 'D = 1900 kg/m³',
  },
  {
    id: 'phys_4_ohm_target',
    subject: 'physics',
    physicsLabId: 'ohm_circuit',
    grade: 9,
    code: 'Lý 4',
    titleVi: 'Chỉnh mạch Định luật Ohm đạt I = 0.60 A',
    missionVi: 'Đóng khóa K và chỉnh mạch đạt I = 0.60 A (±0.05 A), không quá dòng.',
    hintVi: 'Ví dụ U = 6 V, R1 = 10 Ω (mạch đơn).',
    sgkRef: 'KHTN 9 - KNTT, tr. 54, 60, 62',
    targetSummaryVi: 'I ≈ 0.60 A, không quá dòng',
  },
];

export function ArenaPanel({
  activeRoom,
  playerAlias,
  onStartStudentChallenge,
  onRoomCreated,
}: ArenaPanelProps) {
  const [challenges, setChallenges] = useState<ArenaChallenge[]>(FALLBACK_CHALLENGES);
  const [roleTab, setRoleTab] = useState<'student' | 'teacher'>(
    activeRoom ? 'student' : 'student'
  );

  // Teacher state
  const [roomTitle, setRoomTitle] = useState('Đấu trường Thực hành KHTN 6–9');
  const [teacherLabel, setTeacherLabel] = useState('Giáo viên KHTN');
  const [durationSec, setDurationSec] = useState(180);
  const [selectedChallengeIds, setSelectedChallengeIds] = useState<string[]>([
    'chem_1_precipitate',
    'chem_4_silver_mirror',
    'phys_1_spring_target',
    'phys_4_ohm_target',
  ]);
  const [createdRoom, setCreatedRoom] = useState<ArenaRoom | null>(activeRoom);
  const [creating, setCreating] = useState(false);
  const [copied, setCopied] = useState(false);

  // Student join state
  const [joinCode, setJoinCode] = useState(activeRoom?.room_code ?? '');
  const [aliasInput, setAliasInput] = useState(playerAlias || 'HS8A1_01');
  const [joinedRoom, setJoinedRoom] = useState<ArenaRoom | null>(activeRoom);
  const [joining, setJoining] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Live Leaderboard (polling every 3s)
  const watchedRoomCode = (roleTab === 'teacher' ? createdRoom : joinedRoom)?.room_code ?? null;
  const [leaderboard, setLeaderboard] = useState<ArenaLeaderboardEntry[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    void fetchArenaChallenges()
      .then((list) => {
        if (list.length > 0) setChallenges(list);
      })
      .catch(() => {
        // Giữ fallback cục bộ
      });
  }, []);

  useEffect(() => {
    if (!watchedRoomCode) {
      setLeaderboard([]);
      return;
    }
    let mounted = true;
    const load = async () => {
      try {
        const data = await fetchArenaLeaderboard(watchedRoomCode);
        if (!mounted) return;
        setLeaderboard(data.leaderboard);
        setLastUpdated(new Date().toLocaleTimeString('vi-VN'));
      } catch {
        // Bỏ qua lỗi mạng tạm thời giữa các nhịp poll
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 3000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [watchedRoomCode]);

  const toggleChallenge = (id: string) => {
    setSelectedChallengeIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreateRoom = async () => {
    if (selectedChallengeIds.length === 0) {
      setErrorMsg('Hãy chọn ít nhất 1 thử thách trước khi tạo phòng.');
      return;
    }
    setErrorMsg(null);
    setCreating(true);
    try {
      const room = await createArenaRoom({
        title: roomTitle.trim() || 'Đấu trường KHTN 6–9',
        created_by_label: teacherLabel.trim() || 'Giáo viên',
        challenge_ids: selectedChallengeIds,
        duration_seconds: durationSec,
      });
      setCreatedRoom(room);
      setJoinCode(room.room_code);
      onRoomCreated(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo phòng thi đấu.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoinRoom = async () => {
    const code = joinCode.trim().toUpperCase();
    const alias = aliasInput.trim();
    if (code.length < 4) {
      setErrorMsg('Vui lòng nhập mã phòng 6 ký tự do giáo viên cung cấp.');
      return;
    }
    if (!alias) {
      setErrorMsg('Vui lòng nhập biệt danh ẩn danh (vd: HS8A1_01).');
      return;
    }
    setErrorMsg(null);
    setJoining(true);
    try {
      const room = await fetchArenaRoom(code);
      setJoinedRoom(room);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không tìm thấy phòng thi đấu.');
    } finally {
      setJoining(false);
    }
  };

  const copyCode = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <main className="flex-1 overflow-y-auto bg-[#F6F8FB] p-4 sm:p-6 [@media(max-height:520px)]:p-2">
      <div className="mx-auto max-w-6xl space-y-5 [@media(max-height:520px)]:space-y-2">
        {/* Hero Header */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center [@media(max-height:520px)]:gap-2 [@media(max-height:520px)]:p-2.5">
          <div>
            <div className="flex items-center gap-1.5 text-emerald-700">
              <Trophy className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="text-xs font-bold uppercase tracking-widest [@media(max-height:520px)]:text-[10.5px]">
                LabX Arena • Thi Đấu Thực Hành KHTN 6–9
              </span>
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-slate-900 [@media(max-height:520px)]:mt-0.5 [@media(max-height:520px)]:text-sm">
              Đấu trường Thí nghiệm 3D chuẩn GDPT 2018
            </h2>
            <p className="mt-1 text-xs text-slate-600 [@media(max-height:520px)]:hidden">
              Chấm điểm sư phạm công bằng:{' '}
              <span className="font-mono text-emerald-700">
                60 (Đúng) + 25 (An toàn) + 15 (Tốc độ nếu đúng &amp; an toàn) − 5 (Thao tác sai)
              </span>
            </p>
          </div>

          <div className="flex shrink-0 rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setRoleTab('student');
                setErrorMsg(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
                roleTab === 'student'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Học sinh vào phòng</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRoleTab('teacher');
                setErrorMsg(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all cursor-pointer [@media(max-height:520px)]:px-2.5 [@media(max-height:520px)]:py-1 [@media(max-height:520px)]:text-[11px] ${
                roleTab === 'teacher'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Giáo viên tạo phòng</span>
            </button>
          </div>
        </section>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-950/60 px-4 py-3 text-xs font-medium text-rose-900"
          >
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT 7 COLS: Student Join / Challenge Launcher OR Teacher Room Builder */}
          <div className="space-y-4 lg:col-span-7">
            {roleTab === 'student' ? (
              <>
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm [@media(max-height:520px)]:p-3">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 [@media(max-height:520px)]:text-xs">
                    <Users className="h-4 w-4 text-emerald-500" />
                    Tham gia bằng Mã phòng (Không cần đăng nhập)
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 [@media(max-height:520px)]:hidden">
                    Dùng mã ẩn danh (vd: <code className="text-emerald-700">HS8A1_01</code>) — hệ thống tuyệt đối không thu thập họ tên thật.
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 [@media(max-height:520px)]:mt-2 [@media(max-height:520px)]:gap-2">
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-slate-600">Mã phòng (6 ký tự)</span>
                      <input
                        type="text"
                        maxLength={8}
                        value={joinCode}
                        onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                        placeholder="VD: KHTN8A"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-base font-bold uppercase tracking-widest text-emerald-700 outline-none focus:border-emerald-400 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:text-sm"
                      />
                    </label>
                    <label className="space-y-1 text-xs">
                      <span className="font-semibold text-slate-600">Biệt danh ẩn danh</span>
                      <input
                        type="text"
                        maxLength={36}
                        value={aliasInput}
                        onChange={(e) => setAliasInput(e.target.value)}
                        placeholder="VD: HS8A1_05"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 [@media(max-height:520px)]:py-1.5 [@media(max-height:520px)]:text-xs"
                      />
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={joining}
                    onClick={handleJoinRoom}
                    className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-sm font-extrabold text-slate-950 shadow-lg hover:bg-emerald-400 disabled:opacity-60 cursor-pointer [@media(max-height:520px)]:mt-2.5 [@media(max-height:520px)]:py-2 [@media(max-height:520px)]:text-xs"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{joining ? 'Đang kết nối phòng...' : 'Vào phòng thi đấu'}</span>
                  </button>
                </section>

                {/* Loaded Room Challenges */}
                {joinedRoom && (
                  <section className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                      <div>
                        <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-xs font-bold text-emerald-700">
                          PHÒNG {joinedRoom.room_code}
                        </span>
                        <h3 className="mt-1 text-base font-bold text-slate-900">{joinedRoom.title}</h3>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-orange-700">
                        <Clock className="h-4 w-4" />
                        <span>{joinedRoom.duration_seconds} giây / thử thách</span>
                      </div>
                    </div>

                    <div className="mt-3 space-y-2.5">
                      {joinedRoom.challenges.map((ch, idx) => (
                        <div
                          key={ch.id}
                          className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  ch.subject === 'chemistry'
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'bg-amber-50 text-orange-700'
                                }`}
                              >
                                {ch.subject === 'chemistry' ? (
                                  <FlaskConical className="h-3 w-3" />
                                ) : (
                                  <Atom className="h-3 w-3" />
                                )}
                                {ch.code} • KHTN {ch.grade}
                              </span>
                              <span className="text-[11px] text-slate-500">{ch.sgkRef}</span>
                            </div>
                            <h4 className="mt-1 text-sm font-bold text-slate-900">{ch.titleVi}</h4>
                            <p className="mt-0.5 text-xs text-slate-600">{ch.missionVi}</p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              onStartStudentChallenge(
                                joinedRoom,
                                aliasInput.trim() || 'HS_GUEST',
                                idx
                              )
                            }
                            className="flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-sky-400 cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Vào bàn 3D thi ngay</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              /* TEACHER CREATE ROOM FLOW */
              <section className="rounded-2xl border border-blue-200 bg-white p-5 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <PlusCircle className="h-4 w-4 text-sky-400" />
                  Giáo viên tạo phòng thi đấu nhanh
                </h3>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="space-y-1 text-xs sm:col-span-2">
                    <span className="font-semibold text-slate-600">Tên phòng thi đấu</span>
                    <input
                      type="text"
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-600">Thời gian / bài</span>
                    <select
                      value={durationSec}
                      onChange={(e) => setDurationSec(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-blue-500"
                    >
                      <option value={90}>90 giây (Nhanh)</option>
                      <option value={180}>180 giây (Chuẩn)</option>
                      <option value={300}>300 giây (5 phút)</option>
                      <option value={600}>600 giây (10 phút)</option>
                    </select>
                  </label>
                </div>

                {/* Quick Presets */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Chọn bộ thử thách ({selectedChallengeIds.length}/8):
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedChallengeIds(
                          challenges.filter((c) => c.subject === 'chemistry').map((c) => c.id)
                        )
                      }
                      className="rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-sky-500/30 cursor-pointer"
                    >
                      4 bài Hóa
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedChallengeIds(
                          challenges.filter((c) => c.subject === 'physics').map((c) => c.id)
                        )
                      }
                      className="rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-orange-800 hover:bg-amber-500/30 cursor-pointer"
                    >
                      4 bài Lý
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedChallengeIds(challenges.map((c) => c.id))}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-500/30 cursor-pointer"
                    >
                      Tất cả (8)
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {challenges.map((ch) => {
                    const checked = selectedChallengeIds.includes(ch.id);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => toggleChallenge(ch.id)}
                        className={`flex items-start gap-2 rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          checked
                            ? 'border-blue-500 bg-blue-50 text-blue-950 shadow-2xs'
                            : 'border-slate-300/80 bg-slate-50 text-slate-800 hover:border-slate-400'
                        }`}
                      >
                        <CheckCircle2
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            checked ? 'text-emerald-400' : 'text-slate-600'
                          }`}
                        />
                        <div>
                          <div className="text-[11px] font-bold">
                            [{ch.code} • Lớp {ch.grade}] {ch.titleVi}
                          </div>
                          <div className="mt-0.5 text-[10px] opacity-80">{ch.sgkRef}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    aria-label="Tên giáo viên hiển thị"
                    value={teacherLabel}
                    onChange={(e) => setTeacherLabel(e.target.value)}
                    placeholder="Tên giáo viên hiển thị"
                    className="w-48 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-sky-400"
                  />
                  <button
                    type="button"
                    disabled={creating}
                    onClick={handleCreateRoom}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-extrabold text-white shadow-lg hover:bg-sky-400 disabled:opacity-60 cursor-pointer"
                  >
                    <PlusCircle className="h-4 w-4" />
                    <span>{creating ? 'Đang tạo phòng...' : 'Tạo phòng & Sinh mã 6 ký tự'}</span>
                  </button>
                </div>
              </section>
            )}
          </div>

          {/* RIGHT 5 COLS: Above-the-fold Projector Room Code + Live Top 10 Leaderboard (polls every 3s) */}
          <div className="space-y-4 lg:col-span-5">
            {roleTab === 'teacher' && createdRoom && (
              <section className="rounded-2xl border-2 border-emerald-400/75 bg-gradient-to-r from-emerald-950/90 to-sky-950/90 p-4 text-center shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-700">
                  Chiếu mã phòng lên bảng cho học sinh
                </p>
                <div className="mt-1.5 flex items-center justify-center gap-3">
                  <span className="font-mono text-4xl font-black tracking-[0.26em] text-slate-900">
                    {createdRoom.room_code}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCode(createdRoom.room_code)}
                    className="rounded-xl border border-emerald-300 bg-emerald-50 p-2 text-emerald-800 hover:bg-emerald-500/35 cursor-pointer"
                    title="Sao chép mã phòng"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-1.5 text-[11px] text-slate-600">
                  {copied
                    ? 'Đã sao chép mã phòng!'
                    : `${createdRoom.challenges.length} thử thách • ${createdRoom.duration_seconds}s/bài`}
                </p>
              </section>
            )}

            <section className="flex flex-col rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Medal className="h-5 w-5 text-amber-400" />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Bảng Xếp Hạng Trực Tiếp (Top 10)</h3>
                    <p className="text-[11px] text-slate-500">
                      {watchedRoomCode
                        ? `Phòng ${watchedRoomCode} • Tự cập nhật mỗi 3s${
                            lastUpdated ? ` (${lastUpdated})` : ''
                          }`
                        : 'Tạo hoặc nhập mã phòng để xem bảng xếp hạng trực tiếp'}
                    </p>
                  </div>
                </div>
                {watchedRoomCode && (
                  <RefreshCw className="h-4 w-4 animate-spin text-emerald-400 [animation-duration:4s]" />
                )}
              </div>

              <div className="mt-3 flex-1 space-y-2">
                {!watchedRoomCode ? (
                  <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                    <Trophy className="mb-2 h-8 w-8 text-slate-600" />
                    <p>Chưa kết nối phòng thi đấu nào.</p>
                  </div>
                ) : leaderboard.length === 0 ? (
                  <div className="flex h-52 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                    <ShieldCheck className="mb-2 h-8 w-8 text-emerald-500/60" />
                    <p>Phòng {watchedRoomCode} đã mở!</p>
                    <p className="mt-1">Đang chờ bài nộp đầu tiên từ học sinh...</p>
                  </div>
                ) : (
                  leaderboard.map((entry) => (
                    <div
                      key={`${entry.rank}-${entry.player_alias}`}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                        entry.rank === 1
                          ? 'border-amber-400/60 bg-amber-50'
                          : entry.rank === 2
                            ? 'border-slate-400/45 bg-slate-700/45'
                            : entry.rank === 3
                              ? 'border-orange-500/45 bg-orange-500/10'
                              : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-black ${
                            entry.rank === 1
                              ? 'bg-amber-400 text-slate-950'
                              : entry.rank === 2
                                ? 'bg-slate-300 text-slate-950'
                                : entry.rank === 3
                                  ? 'bg-orange-400 text-slate-950'
                                  : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {entry.rank}
                        </span>
                        <div>
                          <div className="text-xs font-bold text-slate-900">{entry.player_alias}</div>
                          <div className="text-[10px] text-slate-500">
                            Đạt {entry.completed_count} bài • Lỗi AT: {entry.total_safety_errors} •{' '}
                            {entry.total_elapsed_seconds}s
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="font-mono text-base font-black text-emerald-700">
                          {entry.total_score}
                        </div>
                        <div className="text-[10px] text-slate-500">điểm</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
