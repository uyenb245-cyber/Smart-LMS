import React, { useState, useMemo } from "react";
import { 
  BookOpen, Clock, Heart, Coins, Search, Compass, Book, Bookmark, Sparkles, 
  ChevronRight, Calendar, Info, RefreshCw, CheckCircle, ArrowLeftRight, HelpCircle,
  MapPin, Star, AlertCircle, X, ChevronLeft, CalendarDays, KeyRound, ShieldAlert
} from "lucide-react";
import { db } from "../services/db";
import { User, Book as BookType, BorrowRecord, Announcement, Notification } from "../types";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";

interface UserDashboardProps {
  user: User;
  onNavigateTab: (tab: string) => void;
  activeTab: string;
}

export default function UserDashboard({ user, onNavigateTab, activeTab }: UserDashboardProps) {
  const [trigger, setTrigger] = useState(0);

  // Search parameters for catalog
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedFloor, setSelectedFloor] = useState("All");

  // Selected book detail state for modal
  const [selectedBook, setSelectedBook] = useState<BookType | null>(null);

  // Load live structures
  const liveBooks = useMemo(() => db.getBooks(), [trigger]);
  const liveBorrows = useMemo(() => {
    return db.getBorrows().filter(r => r.userId === user.id);
  }, [trigger, user.id]);
  const liveAnnouncements = useMemo(() => db.getAnnouncements(), [trigger]);
  const liveNotifications = useMemo(() => {
    return db.getNotifications().filter(n => n.userId === user.id || n.userId === "all");
  }, [trigger, user.id]);
  const favoritesList = useMemo(() => db.getFavorites(), [trigger]);

  // Compute metrics
  const stats = useMemo(() => {
    const checkedOut = liveBorrows.filter(r => r.status === "borrowed" || r.status === "overdue");
    
    // Due soon: within 3 days from now
    const now = Date.now();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
    const dueSoon = checkedOut.filter(r => {
      const due = new Date(r.dueDate).getTime();
      return (due - now) > 0 && (due - now) < threeDaysMs;
    }).length;

    const unpaidFines = liveBorrows
      .filter(r => r.fineAmount > 0 && !r.finePaid)
      .reduce((sum, r) => sum + r.fineAmount, 0);

    return {
      checkedOutCount: checkedOut.length,
      dueSoon,
      favoritesCount: favoritesList.length,
      unpaidFines
    };
  }, [liveBorrows, favoritesList]);

  // Unique categories helper
  const categories = useMemo(() => {
    const list = new Set(liveBooks.map(b => b.category));
    return ["All", ...Array.from(list)];
  }, [liveBooks]);

  // Recommendations slice
  const recommendedBooks = useMemo(() => {
    return liveBooks
      .filter(b => b.availableQuantity > 0)
      .slice(8, 12);
  }, [liveBooks]);

  // Filter indices based on user navigation queries
  const filteredCatalog = useMemo(() => {
    return liveBooks.filter(b => {
      const matchesSearch = b.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            b.author.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            b.isbn.includes(searchQuery);
      
      const matchesCategory = selectedCategory === "All" || b.category === selectedCategory;
      const matchesFloor = selectedFloor === "All" || b.floor.toUpperCase() === selectedFloor.toUpperCase();

      return matchesSearch && matchesCategory && matchesFloor;
    });
  }, [liveBooks, searchQuery, selectedCategory, selectedFloor]);

  // Actions
  const handleRequestBorrow = (bookId: string) => {
    const res = db.requestBorrow(user.id, bookId);
    if (typeof res === "string") {
      alert(res);
    } else {
      alert(`Success! Requested borrow for "${res.bookTitle}". Verification pending staff overview.`);
      setTrigger(t => t + 1);
    }
  };

  const handleRenew = (recordId: string) => {
    const res = db.renewBook(recordId);
    if (typeof res === "string") {
      alert(res);
    } else {
      alert(`Extended! Current due date updated: ${new Date(res.dueDate).toLocaleDateString()}`);
      setTrigger(t => t + 1);
    }
  };

  const handleReturnRequest = (recordId: string) => {
    const success = db.processReturn(recordId);
    if (success) {
      alert("Returned registered successfully! Settle book copies at standard return bins.");
      setTrigger(t => t + 1);
    } else {
      alert("Encountered error registering drop-off.");
    }
  };

  const handleToggleFavorite = (bookId: string) => {
    db.toggleFavorite(bookId);
    setTrigger(t => t + 1);
  };

  // Seeding simulated reading trend line for active dashboard visual
  const activityGraphData = [
    { week: "Wk 1", books: 1 },
    { week: "Wk 2", books: 3 },
    { week: "Wk 3", books: stats.checkedOutCount + 2 },
    { week: "Wk 4", books: stats.checkedOutCount }
  ];

  return (
    <div className="space-y-6 text-left">
      
      {/* ==================== SCREEN 1: MAIN USER DASHBOARD ==================== */}
      {activeTab === "user-dashboard" && (
        <div className="space-y-6">
          {/* Hero Area */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-tr from-slate-900 to-indigo-950 px-6 py-8 border border-white/10 text-white shadow-xl relative">
            <div className="absolute top-0 right-0 h-44 w-44 rounded-full bg-indigo-600/25 blur-3xl pointer-events-none"></div>
            <div className="relative z-10 max-w-2xl">
              <span className="text-[10px] uppercase tracking-widest font-mono text-indigo-300 font-bold bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-1 rounded">
                Personal Reading Portal Active
              </span>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white mt-4 sm:text-3xl">
                Ready for your next chapter, {user.name}?
              </h1>
              <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                Your student profile card ID <span className="font-mono text-indigo-200 font-bold">{user.membershipId}</span> is configured. Request academic volumes, track grace durations, and review notifications.
              </p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button 
                  onClick={() => onNavigateTab("user-browse")} 
                  className="rounded-lg bg-indigo-600 hover:bg-slate-50 hover:text-indigo-950 px-4 py-2 text-xs font-semibold text-white transition-all cursor-pointer shadow-md"
                >
                  Browse Academic Volumes
                </button>
                <button 
                  onClick={() => onNavigateTab("user-profile")} 
                  className="rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 transition-all cursor-pointer"
                >
                  Manage My Profile
                </button>
              </div>
            </div>
          </div>

          {/* KPI Ribbon */}
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[
              { label: "Active Shelved Copies", value: stats.checkedOutCount, desc: "Checked-out copies", icon: <BookOpen className="h-4 w-4 text-indigo-400" /> },
              { label: "Approaching Grace Limit", value: stats.dueSoon, desc: "Due within 72h duration", icon: <Clock className="h-4 w-4 text-amber-400" /> },
              { label: "Starred Study Books", value: stats.favoritesCount, desc: "In favorited stack", icon: <Heart className="h-4 w-4 text-rose-400" /> },
              { label: "Fines outstanding", value: `$${stats.unpaidFines.toFixed(2)}`, desc: "Incurred penalty charges", icon: <Coins className="h-4 w-4 text-emerald-400" /> }
            ].map((k, idx) => (
              <div key={idx} className="bg-white/3 border border-white/10 backdrop-blur-md p-4 rounded-xl flex flex-col justify-between hover:border-white/15 transition-all">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-405 uppercase font-bold text-slate-405">
                  <span>{k.label}</span>
                  {k.icon}
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-bold font-display text-white leading-none block">{k.value}</span>
                  <span className="text-[10px] text-slate-400 mt-1 block">{k.desc}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Main Workspace grid */}
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Active Checkouts summary list column */}
            <div className="lg:col-span-2 bg-white/3 border border-white/10 p-5 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-medium text-sm text-white">Active Borrowings Bookshelf</h3>
                <button onClick={() => onNavigateTab("user-borrowings")} className="text-xs text-indigo-400 hover:underline">
                  Manage Active Books
                </button>
              </div>

              {liveBorrows.filter(r => r.status !== "returned").slice(0, 3).length === 0 ? (
                <div className="py-12 border border-dashed border-white/10 rounded-xl text-center text-xs text-slate-500">
                  No active volume checkouts found.
                </div>
              ) : (
                <div className="space-y-3">
                  {liveBorrows.filter(r => r.status !== "returned").slice(0, 3).map(borrow => {
                    const isLate = new Date(borrow.dueDate).getTime() < Date.now();
                    const isPending = borrow.status === "pending_approval";
                    return (
                      <div key={borrow.id} className="p-3 bg-white/3 border border-white/5 rounded-xl flex items-center justify-between hover:bg-white/5 transition-all">
                        <div>
                          <h4 className="text-xs font-bold text-white line-clamp-1">{borrow.bookTitle}</h4>
                          <span className="text-[10px] font-mono text-slate-400 mt-1 block">
                            {isPending ? "Awaiting approvals" : `Due by: ${new Date(borrow.dueDate).toLocaleDateString()}`}
                          </span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold ${
                          isPending 
                            ? "bg-amber-500/10 border border-amber-500/20 text-amber-400" 
                            : isLate 
                              ? "bg-rose-500/10 border border-rose-500/20 text-rose-300 animate-pulse"
                              : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                        }`}>
                          {isPending ? "Approval Pending" : isLate ? "Overdue" : "Active"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Reading analytics widget column */}
            <div className="bg-white/3 border border-white/10 p-5 rounded-2xl flex flex-col justify-between">
              <div>
                <h3 className="font-display font-medium text-sm text-white">Dynamic Reading Activity</h3>
                <p className="text-[10px] text-slate-405 mt-0.5">Tracking borrow count history log cycles.</p>
              </div>
              <div className="h-28 w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={activityGraphData} margin={{ top: 5, right: 5, left: -30, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                    <XAxis dataKey="week" tick={{ fontSize: 9, fill: "#94a3b8" }} stroke="rgba(255,255,255,0.1)" />
                    <YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "#94a3b8" }} stroke="rgba(255,255,255,0.1)" />
                    <Tooltip contentStyle={{ fontSize: 10, background: "#1e293b", borderColor: "rgba(255,255,255,0.1)" }} />
                    <Area type="monotone" dataKey="books" stroke="#6366f1" fill="#6366f1" fillOpacity={0.1} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Quick recommendations shelf visual & Announcements list widget */}
          <div className="grid gap-6 md:grid-cols-2 text-left">
            <div className="bg-white/3 border border-white/10 p-5 rounded-2xl space-y-4">
              <h3 className="font-display font-medium text-sm text-white flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-amber-400 animate-pulse" /> Popular Recommendations
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {recommendedBooks.map((bk, idx) => (
                  <div key={bk.id || idx} className="p-2.5 bg-white/3 hover:bg-white/5 border border-white/5 rounded-xl flex gap-2.5 transition-all">
                    <img src={bk.coverImage} className="h-14 w-10 object-cover rounded border border-white/5 shadow-md flex-shrink-0" />
                    <div className="min-w-0 flex flex-col justify-between">
                      <div>
                        <h4 className="text-[11px] font-bold text-white truncate" title={bk.title}>{bk.title}</h4>
                        <p className="text-[9px] text-slate-400 mt-0.5 truncate">by {bk.author}</p>
                      </div>
                      <button 
                        onClick={() => handleRequestBorrow(bk.id)} 
                        className="text-[9px] text-indigo-400 font-semibold hover:underline text-left cursor-pointer"
                      >
                        Request Copy
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white/3 border border-white/10 p-5 rounded-2xl space-y-4">
              <h3 className="font-display font-medium text-sm text-white">Latest Library Announcements</h3>
              {liveAnnouncements.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500">No board bulletins posted.</div>
              ) : (
                <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                  {liveAnnouncements.slice(0, 3).map(ann => (
                    <div key={ann.id} className="p-3 bg-white/3 hover:bg-white/5 border border-white/5 rounded-lg flex flex-col justify-between">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className={`px-1.5 py-0.2 rounded font-bold text-[8px] uppercase ${
                          ann.priority === "high" ? "bg-rose-500/10 text-rose-300" : "bg-white/10 text-slate-300"
                        }`}>{ann.priority} priority</span>
                        <span className="text-slate-500 font-mono">{new Date(ann.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="text-xs font-bold text-white mt-1.5 leading-snug">{ann.title}</h4>
                      <p className="text-[10px] text-slate-300 mt-1 leading-normal line-clamp-2">{ann.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== SCREEN 2: BROWSE CATALOG ==================== */}
      {activeTab === "user-browse" && (
        <div className="space-y-6">
          {/* Headline */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-white tracking-tight">Academic Book Index catalog</h1>
              <p className="text-xs text-slate-400">Filter, locate floor shelves, and request titles across a pre-seeded index of 312 books.</p>
            </div>

            {/* Quick search inputs */}
            <div className="flex flex-wrap gap-2 text-xs">
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search title, author or ISBN..." 
                  className="pl-8 pr-3 py-2 border border-white/10 rounded-lg bg-white/5 text-xs text-white placeholder-slate-450 outline-none focus:border-indigo-500 w-full sm:w-56"
                />
              </div>

              <select 
                value={selectedCategory}
                onChange={e => { setSelectedCategory(e.target.value); }}
                className="border border-white/10 bg-slate-900 border border-white/10 rounded-lg text-xs py-2 px-3 text-slate-300 outline-none"
              >
                <option value="All">All Categories</option>
                {categories.filter(c => c !== "All").map((cat, i) => (
                  <option key={i} value={cat}>{cat}</option>
                ))}
              </select>

              <select 
                value={selectedFloor}
                onChange={e => { setSelectedFloor(e.target.value); }}
                className="border border-white/10 bg-slate-900 border border-white/10 rounded-lg text-xs py-2 px-3 text-slate-300 outline-none"
              >
                <option value="All">All Floors</option>
                <option value="1F">1st Floor (Computer Sciences)</option>
                <option value="2F">2nd Floor (Artificial Intelligence)</option>
                <option value="3F">3rd Floor (Software Engineering)</option>
                <option value="4F">4th Floor (Physics / Maths)</option>
              </select>
            </div>
          </div>

          {/* Book Catalog Grid */}
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 select-none">
            {filteredCatalog.slice(0, 48).map(bk => {
              const isFav = favoritesList.includes(bk.id);
              return (
                <div key={bk.id} className="bg-white/3 border border-white/10 rounded-xl p-3.5 flex flex-col justify-between hover:bg-white/5 hover:border-white/15 transition-all text-left">
                  <div>
                    {/* Cover Wrap */}
                    <div className="aspect-[4/5] rounded-lg overflow-hidden bg-white/5 relative mb-3.5 border border-white/5 group">
                      <img src={bk.coverImage} alt={bk.title} referrerPolicy="no-referrer" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                      <button 
                        onClick={() => handleToggleFavorite(bk.id)}
                        className="absolute top-2 right-2 h-7 w-7 bg-slate-900/90 border border-white/10 rounded-full flex items-center justify-center text-slate-200 hover:text-rose-400 active:scale-95 transition-colors cursor-pointer"
                        title="Star Favorite Copy"
                      >
                        <Heart className={`h-3.5 w-3.5 ${isFav ? "text-rose-500 fill-rose-500" : ""}`} />
                      </button>
                    </div>

                    <span className="text-[8px] font-mono text-indigo-300 uppercase font-bold bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded">
                      {bk.category}
                    </span>
                    <h3 className="font-display font-bold text-xs text-white mt-2 leading-snug line-clamp-1 cursor-pointer hover:underline" onClick={() => setSelectedBook(bk)}>
                      {bk.title}
                    </h3>
                    <p className="text-[10px] text-slate-400">by {bk.author}</p>
                    
                    {/* Shelf specifications info */}
                    <div className="mt-3.5 bg-white/2 rounded-lg p-2 flex items-center justify-between text-[9px] font-mono text-slate-400 border border-white/5">
                      <div className="flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-indigo-400 shrink-0" />
                        <span>Shelf {bk.positionCode} ({bk.floor})</span>
                      </div>
                      <span className={bk.availableQuantity === 0 ? "text-rose-400 font-bold" : "text-emerald-400"}>
                        {bk.availableQuantity} of {bk.quantity} Available
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex gap-1.5">
                    <button 
                      onClick={() => setSelectedBook(bk)}
                      className="flex-1 rounded-lg border border-white/10 text-slate-350 hover:bg-white/5 text-[11px] font-semibold py-2 cursor-pointer transition-all text-center"
                    >
                      View Coordinates
                    </button>
                    <button 
                      onClick={() => handleRequestBorrow(bk.id)}
                      disabled={bk.availableQuantity <= 0}
                      className={`flex-1 rounded-lg text-[11px] font-bold py-2 shadow-md cursor-pointer transition-all ${
                        bk.availableQuantity <= 0 
                          ? "bg-slate-800 text-slate-500 cursor-not-allowed" 
                          : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      }`}
                    >
                      {bk.availableQuantity <= 0 ? "Out of Stock" : "Request Borrow"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredCatalog.length === 0 && (
            <div className="text-center py-24 border border-dashed border-white/10 rounded-xl">
              <span className="text-slate-450 font-mono text-xs block">No matching academic volumes coordinates indexed. Try typing other parameters.</span>
            </div>
          )}
        </div>
      )}

      {/* ==================== SCREEN 3: MY ACTIVE BORROWINGS ==================== */}
      {activeTab === "user-borrowings" && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">Active Borrowings & Extensions</h1>
            <p className="text-xs text-slate-400">Manage active checkouts, apply for grace extensions, and launch return checkout coordinates.</p>
          </div>

          <div className="bg-white/3 border border-white/10 rounded-xl p-5 text-left">
            {liveBorrows.filter(r => r.status !== "returned").length === 0 ? (
              <div className="p-12 border border-dashed border-white/10 rounded-xl text-center text-xs text-slate-500">
                <Bookmark className="h-8 w-8 mx-auto mb-2 text-slate-500" />
                <p>No active borrowings logged on your student catalog cabinet.</p>
                <button onClick={() => onNavigateTab("user-browse")} className="mt-3 text-xs text-indigo-400 font-bold hover:underline">
                  Search 500+ book stack →
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto text-xs">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 text-[10px] font-mono">
                      <th className="py-3">Book Title</th>
                      <th className="py-3">Status</th>
                      <th className="py-3">Checked Out Date</th>
                      <th className="py-3">Expected Return Due</th>
                      <th className="py-3 text-center">Grace Extensions Log</th>
                      <th className="py-3 text-right">Self Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {liveBorrows.filter(r => r.status !== "returned").map(loan => {
                      const isLate = new Date(loan.dueDate).getTime() < Date.now();
                      const isPending = loan.status === "pending_approval";
                      return (
                        <tr key={loan.id} className="hover:bg-white/2 transition-colors">
                          <td className="py-4 font-bold text-white">{loan.bookTitle}</td>
                          <td className="py-4">
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-semibold border ${
                              isPending 
                                ? "bg-amber-500/10 border-amber-500/20 text-amber-400" 
                                : isLate 
                                  ? "bg-rose-500/10 border-rose-500/20 text-rose-300 animate-pulse"
                                  : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                            }`}>
                              {isPending ? "Awaiting approvals" : isLate ? "Overdue penalty" : "Checked Out"}
                            </span>
                          </td>
                          <td className="py-4 text-[10px] font-mono text-slate-400">
                            {isPending ? "-" : new Date(loan.borrowedAt).toLocaleDateString()}
                          </td>
                          <td className="py-4 text-[10px] font-mono">
                            {isPending ? "-" : (
                              <span className={isLate ? "text-rose-300 underline font-semibold" : "text-slate-350"}>
                                {new Date(loan.dueDate).toLocaleDateString()}
                              </span>
                            )}
                          </td>
                          <td className="py-4 text-center font-semibold font-mono text-slate-300">
                            {isPending ? "-" : `${loan.renewedCount} of 3 extensions`}
                          </td>
                          <td className="py-4 text-right flex items-center justify-end gap-2">
                            {!isPending ? (
                              <>
                                <button 
                                  onClick={() => handleRenew(loan.id)}
                                  disabled={loan.renewedCount >= 3}
                                  className={`rounded-lg text-[10px] px-3 py-2 font-bold border transition-all ${
                                    loan.renewedCount >= 3 
                                      ? "border-white/5 text-slate-500 cursor-not-allowed" 
                                      : "border-white/10 text-slate-300 hover:bg-white/5"
                                  }`}
                                  title={loan.renewedCount >= 3 ? "Extension limit hit" : "Extend by 14 days"}
                                >
                                  Renew Loan
                                </button>
                                <button 
                                  onClick={() => handleReturnRequest(loan.id)}
                                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[10px] px-3 py-2 font-bold cursor-pointer transition-all shadow-md"
                                >
                                  Return Book
                                </button>
                              </>
                            ) : (
                              <span className="text-[11px] text-slate-500 italic">Pre-approval vetting</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SCREEN 4: BORROW HISTORY ==================== */}
      {activeTab === "user-history" && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">Personal Borrow History log</h1>
            <p className="text-xs text-slate-400">Complete historical archives of previous checkouts, returned book logs, and penalty audits.</p>
          </div>

          <div className="bg-white/3 border border-white/10 rounded-xl p-5 text-left text-xs font-sans">
            {liveBorrows.length === 0 ? (
              <p className="text-slate-500 text-center py-10">No checkout history is recorded for this user.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-400 text-[10px] font-mono uppercase">
                      <th className="py-3">Book title</th>
                      <th className="py-3">Checked Out Date</th>
                      <th className="py-3">Returned Settle Date</th>
                      <th className="py-3">Incurred Overdues</th>
                      <th className="py-3 text-center">Status Badge</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {liveBorrows.map(log => {
                      const isPending = log.status === "pending_approval";
                      return (
                        <tr key={log.id} className="hover:bg-white/2 transition-all">
                          <td className="py-3.5 font-bold text-white">{log.bookTitle}</td>
                          <td className="py-3.5 font-mono text-slate-400">{isPending ? "Pending review" : new Date(log.borrowedAt).toLocaleDateString()}</td>
                          <td className="py-3.5 font-mono text-slate-400">
                            {log.returnedAt ? new Date(log.returnedAt).toLocaleDateString() : <span className="text-slate-500">Not returned yet</span>}
                          </td>
                          <td className="py-3.5 font-mono font-bold">
                            {log.fineAmount > 0 ? (
                              <span className={log.finePaid ? "text-emerald-500" : "text-rose-400"}>
                                ${log.fineAmount.toFixed(2)} {log.finePaid ? "(Settled)" : "(Surcharge)"}
                              </span>
                            ) : "None"}
                          </td>
                          <td className="py-3.5 text-center">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border capitalize ${
                              log.status === "returned" 
                                ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" 
                                : isPending
                                  ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                                  : "bg-indigo-500/10 border-indigo-500/20 text-indigo-400"
                            }`}>
                              {log.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== SCREEN 5: FAVORITES ==================== */}
      {activeTab === "user-favorites" && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">Starred study favorites Stack</h1>
            <p className="text-xs text-slate-400">Visual shelf of textbooks starred for quick referencing, coordinate updates and direct borrowing.</p>
          </div>

          {liveBooks.filter(b => favoritesList.includes(b.id)).length === 0 ? (
            <div className="p-16 border border-dashed border-white/10 rounded-xl text-center text-xs text-slate-500 max-w-xl mx-auto">
              <Heart className="h-8 w-8 mx-auto mb-2 text-slate-500" />
              <p className="font-bold text-slate-350">Star shelf is completely clean!</p>
              <p className="mt-1">Add book favorites from browse catalogue center for quick coordinate lookup lists.</p>
              <button onClick={() => onNavigateTab("user-browse")} className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors cursor-pointer">
                Browse index now
              </button>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {liveBooks.filter(b => favoritesList.includes(b.id)).map(fav => (
                <div key={fav.id} className="bg-white/3 border border-white/10 rounded-xl p-3 flex flex-col justify-between hover:bg-white/5 transition-all text-left">
                  <div>
                    <div className="aspect-[4/5] rounded-lg overflow-hidden bg-white/5 relative mb-3 border border-white/10">
                      <img src={fav.coverImage} className="w-full h-full object-cover" />
                      <button 
                        onClick={() => handleToggleFavorite(fav.id)}
                        className="absolute top-2 right-2 h-6 w-6 bg-slate-900 border border-white/10 text-rose-400 rounded-full flex items-center justify-center cursor-pointer"
                      >
                        <Heart className="h-3 w-3 fill-rose-450 text-rose-500" />
                      </button>
                    </div>
                    <span className="text-[8px] font-mono text-indigo-300 font-bold uppercase bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded">
                      {fav.category}
                    </span>
                    <h4 className="font-display font-bold text-xs text-white mt-1.5 line-clamp-1 truncate" title={fav.title}>{fav.title}</h4>
                    <p className="text-[10px] text-slate-400">by {fav.author}</p>
                    
                    <p className="text-[9px] font-mono text-slate-500 mt-2">
                      Coordinates: Floor {fav.floor} / Shelf {fav.positionCode}
                    </p>
                  </div>
                  <div className="mt-4 flex gap-1.5">
                    <button 
                      onClick={() => handleRequestBorrow(fav.id)}
                      disabled={fav.availableQuantity <= 0}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                    >
                      {fav.availableQuantity <= 0 ? "Out of Copy" : "1-Click Request"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== SCREEN 6: NOTIFICATIONS ==================== */}
      {activeTab === "user-notifs" && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-white tracking-tight">Notifications & Broadcast alerts</h1>
            <p className="text-xs text-slate-400">A central workspace audit center of system notifications, borrow approval alerts and campus board bulletins.</p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* System notifications Alerts list */}
            <div className="bg-white/3 border border-white/10 rounded-xl p-5 space-y-4 text-left">
              <h3 className="font-display font-medium text-sm text-white">Direct Alert Inbox</h3>
              
              {liveNotifications.length === 0 ? (
                <p className="text-slate-500 text-center py-10 text-xs">No notifications registered logged.</p>
              ) : (
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                  {liveNotifications.map(notif => (
                    <div key={notif.id} className="p-3 bg-white/3 border border-white/5 rounded-lg">
                      <div className="flex items-center justify-between text-[10px] text-slate-450">
                        <div className="flex items-center gap-1.5">
                          <span className={`h-1.5 w-1.5 rounded-full ${
                            notif.type === "success" ? "bg-emerald-400" :
                            notif.type === "warning" ? "bg-amber-400" :
                            notif.type === "danger" ? "bg-rose-500" : "bg-indigo-400"
                          }`}></span>
                          <span className="font-bold text-slate-250 uppercase">{notif.title}</span>
                        </div>
                        <span className="font-mono">{new Date(notif.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{notif.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* General Campus Announcements bulletins */}
            <div className="bg-white/3 border border-white/10 rounded-xl p-5 space-y-4 text-left">
              <h3 className="font-display font-medium text-sm text-white">Academic Bulletin Postings</h3>
              
              {liveAnnouncements.length === 0 ? (
                <p className="text-slate-500 text-center py-10 text-xs">No postings cataloged.</p>
              ) : (
                <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                  {liveAnnouncements.map(ann => (
                    <div key={ann.id} className="p-4 bg-white/3 border border-white/5 rounded-lg flex flex-col justify-between">
                      <div className="flex items-center justify-between text-[10px] text-slate-450">
                        <span className={`px-1.5 py-0.2 rounded font-bold text-[8px] uppercase ${
                          ann.priority === "high" ? "bg-rose-500/10 text-rose-300 border border-rose-500/20" : "bg-white/10 text-slate-300"
                        }`}>{ann.priority} priority</span>
                        <span className="font-mono">{new Date(ann.createdAt).toLocaleDateString()}</span>
                      </div>
                      <h4 className="text-xs font-bold text-white mt-2 leading-snug">{ann.title}</h4>
                      <p className="text-[11px] text-slate-350 mt-1 pb-2 leading-relaxed whitespace-pre-line">{ann.content}</p>
                      <div className="pt-2 border-t border-white/5 flex justify-between text-[9px] font-mono text-slate-500">
                        <span>Librarian desk: {ann.authorName}</span>
                        <span className="text-emerald-400">Compliance Audited</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CORE CO-MODAL: BOOK DETAIL COORDINATES ==================== */}
      {selectedBook && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 text-left">
          <div className="bg-slate-900 border border-white/15 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl relative animate-in zoom-in-95 leading-normal">
            <button 
              onClick={() => setSelectedBook(null)}
              className="absolute top-4 right-4 h-8 w-8 bg-white/5 border border-white/10 hover:bg-white/10 rounded-full flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="p-6 grid gap-6 sm:grid-cols-3">
              {/* Cover Column */}
              <div className="sm:col-span-1">
                <img src={selectedBook.coverImage} className="w-full h-auto aspect-[3/4] object-cover rounded-xl border border-white/10 shadow-lg" />
              </div>

              {/* Specs Column */}
              <div className="sm:col-span-2 space-y-3.5">
                <div>
                  <span className="text-[8px] font-mono text-indigo-300 font-bold uppercase bg-indigo-500/10 border border-indigo-500/20 px-2 py-0.5 rounded">
                    {selectedBook.category}
                  </span>
                  <h2 className="text-sm font-bold text-white mt-1 leading-tight">{selectedBook.title}</h2>
                  <p className="text-xs text-slate-400 mt-1">by {selectedBook.author}</p>
                </div>

                <div className="space-y-2 border-y border-white/5 py-4 text-xs font-sans">
                  <div className="flex justify-between">
                    <span className="text-slate-450">ISBN Serial:</span>
                    <strong className="text-slate-200 font-mono font-medium">{selectedBook.isbn}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-450">Floor Level:</span>
                    <strong className="text-slate-200 font-semibold">{selectedBook.floor} Level Panel</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-450">Aisle Row:</span>
                    <strong className="text-slate-200 font-medium">{selectedBook.row}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-450">Shelf Position Code:</span>
                    <strong className="text-indigo-400 font-mono font-bold uppercase">{selectedBook.positionCode}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-450">Storage ShelfLocation:</span>
                    <strong className="text-slate-200 font-light text-[11px] font-mono">{selectedBook.shelfLocation || `${selectedBook.floor} - ${selectedBook.row} - ${selectedBook.positionCode}`}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-450">Stock Available:</span>
                    <strong className={selectedBook.availableQuantity > 0 ? "text-emerald-400 font-bold font-mono" : "text-rose-400 font-bold font-mono"}>
                      {selectedBook.availableQuantity} of {selectedBook.quantity} copies in Stock
                    </strong>
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed font-sans">{selectedBook.description}</p>

                <div className="pt-2 flex gap-2">
                  <button 
                    onClick={() => { handleRequestBorrow(selectedBook.id); setSelectedBook(null); }}
                    disabled={selectedBook.availableQuantity <= 0}
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed text-white font-bold text-xs transition-colors cursor-pointer"
                  >
                    {selectedBook.availableQuantity > 0 ? "Submit 1-Click Request" : "Out of Stack Copies"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
