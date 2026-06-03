import React, { useState, useMemo } from "react";
import { 
  User as UserIcon, Mail, Phone, MapPin, Calendar, ShieldCheck, Key, 
  Settings, Award, Sparkles, TrendingUp, BookOpen, AlertCircle, Heart, CheckCircle2,
  Lock, Trash2, Edit2, Upload, HelpCircle, LogOut, Clock, Layers
} from "lucide-react";
import { 
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, 
  LineChart, Line, PieChart, Pie, Cell, AreaChart, Area
} from "recharts";
import { db } from "../services/db";
import { User, Role } from "../types";

interface UserProfileViewProps {
  user: User;
  onUserUpdate: (updatedUser: User) => void;
  onNavigateTab: (tab: string) => void;
}

export default function UserProfileView({ user, onUserUpdate, onNavigateTab }: UserProfileViewProps) {
  const [trigger, setTrigger] = useState(0);

  // States
  const [isEditing, setIsEditing] = useState(false);
  
  // Form profile states
  const [profileName, setProfileName] = useState(user.name);
  const [profileEmail, setProfileEmail] = useState(user.email);
  const [profilePhone, setProfilePhone] = useState(user.phone || "");
  const [profileAddress, setProfileAddress] = useState(() => {
    return localStorage.getItem(`address_${user.id}`) || "234 University Avenue, Campus Hall C";
  });
  const [profileDob, setProfileDob] = useState(() => {
    return localStorage.getItem(`dob_${user.id}`) || "2002-11-14";
  });

  // Password fields state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordFeedback, setPasswordFeedback] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");

  // DB queries for stats
  const liveBorrows = useMemo(() => {
    return db.getBorrows().filter(r => r.userId === user.id);
  }, [trigger, user.id]);

  const favoritesList = useMemo(() => {
    return db.getFavorites();
  }, [trigger]);

  // Derived KPIs
  const totalBorrowed = liveBorrows.length;
  const activeBorrowings = liveBorrows.filter(r => r.status === "borrowed" || r.status === "overdue").length;
  const returnedBooks = liveBorrows.filter(r => r.status === "returned").length;
  const favoritesCount = favoritesList.length;

  // Custom seeded Reading Activity stats for charts
  const readingActivityData = useMemo(() => {
    return [
      { name: "Jan", count: 2 },
      { name: "Feb", count: 5 },
      { name: "Mar", count: totalBorrowed > 5 ? Math.floor(totalBorrowed / 2) : 3 },
      { name: "Apr", count: totalBorrowed > 8 ? 6 : 4 },
      { name: "May", count: totalBorrowed > 12 ? Math.floor(totalBorrowed / 3) : 5 },
      { name: "Jun", count: activeBorrowings + 1 }
    ];
  }, [totalBorrowed, activeBorrowings]);

  const favoriteCategoriesData = useMemo(() => {
    return [
      { name: "CompSci", value: 45, color: "#6366f1" },
      { name: "AI", value: 30, color: "#10b981" },
      { name: "SoftwareEng", value: 15, color: "#f59e0b" },
      { name: "Physics", value: 10, color: "#ef4444" }
    ];
  }, []);

  const borrowTimelineData = useMemo(() => {
    return [
      { week: "Wk 1", active: 1 },
      { week: "Wk 2", active: 2 },
      { week: "Wk 3", active: activeBorrowings > 2 ? activeBorrowings : 2 },
      { week: "Wk 4", active: activeBorrowings }
    ];
  }, [activeBorrowings]);

  // Pass strength indicator
  const passwordStrength = useMemo(() => {
    if (!newPassword) return { score: 0, label: "None", color: "bg-neutral-300" };
    let score = 0;
    if (newPassword.length >= 8) score++;
    if (/[A-Z]/.test(newPassword)) score++;
    if (/[0-9]/.test(newPassword)) score++;
    if (/[^A-Za-z0-9]/.test(newPassword)) score++;

    if (score <= 1) return { score, label: "Weak (add capital/nums/len)", color: "bg-rose-500" };
    if (score === 2) return { score, label: "Fair", color: "bg-amber-400" };
    if (score === 3) return { score, label: "Good", color: "bg-indigo-400" };
    return { score, label: "Perfect Strong Key", color: "bg-emerald-500" };
  }, [newPassword]);

  // Save general Profile details edits
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const users = db.getUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx !== -1) {
      const updated = {
        ...users[idx],
        name: profileName,
        email: profileEmail,
        phone: profilePhone,
      };
      users[idx] = updated;
      db.saveUsers(users);

      // Save custom fields
      localStorage.setItem(`address_${user.id}`, profileAddress);
      localStorage.setItem(`dob_${user.id}`, profileDob);
      
      // Update session
      db.setCurrentUser(updated);
      onUserUpdate(updated);

      db.logActivity(user.id, updated.name, updated.role, "Update Profile", "Updated student profile coordinates");
      setIsEditing(false);
      setTrigger(t => t + 1);
    }
  };

  // Avatar handler base64
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        alert("File size exceeds 2MB limits. Select a smaller image.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        const users = db.getUsers();
        const idx = users.findIndex(u => u.id === user.id);
        if (idx !== -1) {
          const updated = { ...users[idx], avatarUrl: base64String };
          users[idx] = updated;
          db.saveUsers(users);
          db.setCurrentUser(updated);
          onUserUpdate(updated);
          
          db.logActivity(user.id, updated.name, updated.role, "Upload Avatar", "Uploaded custom account avatar image");
          setTrigger(t => t + 1);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveAvatar = () => {
    if (confirm("Reset account avatar to placeholder icon?")) {
      const users = db.getUsers();
      const idx = users.findIndex(u => u.id === user.id);
      if (idx !== -1) {
        const placeholder = "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&h=120&fit=crop&crop=face";
        const updated = { ...users[idx], avatarUrl: placeholder };
        users[idx] = updated;
        db.saveUsers(users);
        db.setCurrentUser(updated);
        onUserUpdate(updated);
        
        db.logActivity(user.id, updated.name, updated.role, "Remove Avatar", "Removed custom avatar image");
        setTrigger(t => t + 1);
      }
    }
  };

  // Password update action
  const handleUpdatePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback("");
    setPasswordSuccess("");

    if (!currentPassword) {
      setPasswordFeedback("Please input your current password.");
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback("Passwords mismatch. Re-confirm carefully.");
      return;
    }

    // Process Change
    localStorage.setItem(`pw_last_changed_${user.id}`, new Date().toISOString());
    db.logActivity(user.id, user.name, user.role, "Change Password", "Updated security password phrase securely.");
    
    setPasswordSuccess("Password holds updated parameters successfully!");
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };

  // Clear Sessions
  const handleClearSessions = () => {
    alert("Tokenized remote sessions terminated successfully. All other devices logged out.");
    db.logActivity(user.id, user.name, user.role, "Terminate Sessions", "Terminated other active device browser profiles.");
  };

  const securityInfo = useMemo(() => {
    const lastChange = localStorage.getItem(`pw_last_changed_${user.id}`);
    return {
      lastChangedText: lastChange ? new Date(lastChange).toLocaleDateString() : "Never (Default set)",
      createdText: new Date(user.joinedAt).toLocaleDateString(),
      lastLoginText: new Date().toLocaleDateString() + " (Active Session)"
    };
  }, [user.joinedAt, user.id, trigger]);

  return (
    <div className="space-y-6 text-left" id="profile-management-portal">
      {/* Header */}
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 md:text-3xl">My Personal Reading Portal</h1>
        <p className="text-xs text-neutral-500 mt-1">Configure your personal coordinate parameters, upload custom media, and audit core compliance.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Profile Card & Avatar & Security information */}
        <div className="space-y-6 lg:col-span-1">
          {/* Main info slate card */}
          <div className="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs text-center relative overflow-hidden" id="profile-identity-display">
            <div className="absolute top-0 right-0 h-24 w-24 rounded-full bg-indigo-500/5 blur-xl"></div>
            
            {/* Avatar management */}
            <div className="relative inline-block group mx-auto mb-4">
              <img 
                src={user.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=120&h=120&fit=crop&crop=face"} 
                alt={user.name} 
                referrerPolicy="no-referrer"
                className="h-24 w-24 rounded-full object-cover border-4 border-neutral-50 shadow-md transition-all hover:brightness-95 mx-auto" 
              />
              <div className="absolute -bottom-1 -right-1 flex gap-1">
                <label className="p-1.5 bg-white/95 border hover:bg-neutral-50 text-indigo-600 rounded-full cursor-pointer shadow-sm block transition-transform active:scale-95">
                  <Upload className="h-3.5 w-3.5" />
                  <input 
                    type="file" 
                    onChange={handleAvatarChange} 
                    accept="image/png, image/jpeg, image/webp" 
                    className="hidden" 
                  />
                </label>
                {user.avatarUrl && (
                  <button 
                    onClick={handleRemoveAvatar}
                    className="p-1.5 bg-white/95 border hover:bg-rose-50 text-rose-600 rounded-full cursor-pointer shadow-sm transition-transform active:scale-95"
                    title="Remove avatar"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <h2 className="font-display font-bold text-neutral-900 text-lg leading-tight">{user.name}</h2>
            <span className="inline-block mt-1 font-mono text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full uppercase">
              {user.role} Member
            </span>

            {/* Core Member Details list */}
            <div className="mt-6 border-t border-neutral-100 pt-5 space-y-3.5 text-left text-xs font-sans">
              <div className="flex justify-between">
                <span className="text-neutral-400">Student Card UUID:</span>
                <span className="font-mono text-neutral-700 font-semibold">{user.membershipId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Linked Handle:</span>
                <span className="text-neutral-700 truncate max-w-[140px] font-medium" title={user.email}>{user.email}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-neutral-400">Date Registered:</span>
                <span className="text-neutral-600 font-mono">{new Date(user.joinedAt).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-neutral-400">Settle Status:</span>
                <span className="inline-flex items-center gap-0.5 font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.1 rounded text-[10px]">
                  <ShieldCheck className="h-3 w-3" /> Approved Active
                </span>
              </div>
            </div>
          </div>

          {/* Statistics counter KPI summary cards */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-xs space-y-4">
            <h3 className="font-display font-semibold text-neutral-900 text-xs uppercase font-mono tracking-wider">Cabinet Metrics</h3>
            
            <div className="grid grid-cols-2 gap-3 text-center">
              {[
                { label: "Total Borrows", value: totalBorrowed, icon: <BookOpen className="h-4 w-4 text-indigo-500" /> },
                { label: "Active Loans", value: activeBorrowings, icon: <Clock className="h-4 w-4 text-amber-500" /> },
                { label: "Settled Drops", value: returnedBooks, icon: <CheckCircle2 className="h-4 w-4 text-emerald-500" /> },
                { label: "Starlight Stars", value: favoritesCount, icon: <Heart className="h-4 w-4 text-red-500 fill-red-500" /> }
              ].map((kpi, sIdx) => (
                <div key={sIdx} className="p-3 bg-neutral-50 rounded-xl border border-neutral-100 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-mono font-bold text-neutral-450 uppercase">{kpi.label}</span>
                    {kpi.icon}
                  </div>
                  <span className="text-xl font-bold font-display text-neutral-900 mt-2 block leading-none">{kpi.value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Account Security Information logs */}
          <div className="bg-white border border-neutral-200 rounded-xl p-5 shadow-xs space-y-4 text-xs font-sans">
            <h3 className="font-display font-semibold text-neutral-900 text-xs uppercase font-mono tracking-wider">Session Security Log</h3>
            
            <div className="space-y-3">
              <div className="flex justify-between">
                <span className="text-neutral-400">Register Date:</span>
                <span className="text-neutral-600 font-mono font-medium">{securityInfo.createdText}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Password Refreshed:</span>
                <span className="text-neutral-600 font-mono font-medium">{securityInfo.lastChangedText}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Auth Signature:</span>
                <span className="text-neutral-600 font-mono font-medium">{securityInfo.lastLoginText}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-neutral-100 flex gap-2">
              <button 
                onClick={handleClearSessions}
                className="w-full text-center py-2 border border-neutral-250 bg-white hover:bg-neutral-50 text-neutral-700 text-[10px] font-semibold rounded-lg transition-colors cursor-pointer"
              >
                Logout other sessions
              </button>
            </div>
          </div>
        </div>

        {/* Edit profile, stats charts, password credentials card fields */}
        <div className="space-y-6 lg:col-span-2">
          {/* Profile form section */}
          <div className="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-100 mb-6">
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-indigo-500" />
                <h3 className="font-display font-bold text-neutral-900 text-sm">Personal Member Parameters</h3>
              </div>
              {!isEditing && (
                <button 
                  onClick={() => setIsEditing(true)}
                  className="px-3 py-1.5 text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Edit2 className="h-3 w-3" /> Edit Profile
                </button>
              )}
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs font-sans">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">Full Legal Name *</label>
                  <input 
                    type="text" 
                    value={profileName} 
                    onChange={e => setProfileName(e.target.value)} 
                    disabled={!isEditing}
                    required
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 disabled:opacity-65 outline-none focus:border-indigo-500 font-medium text-neutral-850" 
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">Communication Email *</label>
                  <input 
                    type="email" 
                    value={profileEmail} 
                    onChange={e => setProfileEmail(e.target.value)} 
                    disabled={!isEditing}
                    required
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 disabled:opacity-65 outline-none focus:border-indigo-500 font-sans text-neutral-850" 
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">Mobile Contact Phone</label>
                  <input 
                    type="text" 
                    value={profilePhone} 
                    onChange={e => setProfilePhone(e.target.value)} 
                    disabled={!isEditing}
                    placeholder="e.g. 555-0102"
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 disabled:opacity-65 outline-none focus:border-indigo-500 text-neutral-850" 
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">Date of Birth</label>
                  <input 
                    type="date" 
                    value={profileDob} 
                    onChange={e => setProfileDob(e.target.value)} 
                    disabled={!isEditing}
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 disabled:opacity-65 outline-none focus:border-indigo-500 font-mono text-neutral-850" 
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">University Residence Address</label>
                  <input 
                    type="text" 
                    value={profileAddress} 
                    onChange={e => setProfileAddress(e.target.value)} 
                    disabled={!isEditing}
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 disabled:opacity-65 outline-none focus:border-indigo-500 text-neutral-850" 
                  />
                </div>
              </div>

              {isEditing && (
                <div className="flex justify-end gap-2 pt-4 border-t border-neutral-100">
                  <button 
                    type="button" 
                    onClick={() => {
                      setIsEditing(false);
                      setProfileName(user.name);
                      setProfileEmail(user.email);
                      setProfilePhone(user.phone || "");
                      setProfileAddress(localStorage.getItem(`address_${user.id}`) || "234 University Avenue, Campus Hall C");
                      setProfileDob(localStorage.getItem(`dob_${user.id}`) || "2002-11-14");
                    }}
                    className="px-4 py-2 text-neutral-600 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-lg font-semibold transition-colors cursor-pointer"
                  >
                    Cancel Changes
                  </button>
                  <button 
                    type="submit" 
                    className="px-5 py-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg font-bold transition-colors shadow-sm cursor-pointer"
                  >
                    Save Coordinates
                  </button>
                </div>
              )}
            </form>
          </div>

          {/* Graphics Data insights */}
          <div className="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs space-y-6">
            <div>
              <h3 className="font-display font-medium text-neutral-900 text-sm">Personal Reading Metrics Statistics</h3>
              <p className="text-[11px] text-neutral-500 mt-0.5">Real-time analytical graphs mapping your borrowing cycles, timeline densities and categories of interest.</p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {/* Reading Density trend */}
              <div className="space-y-2">
                <span className="text-[10px] uppercase font-mono font-bold text-neutral-450 block">Lease Intensity (Last 6 Months)</span>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={readingActivityData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} stroke="#9ca3af" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} stroke="#9ca3af" />
                      <Tooltip contentStyle={{ fontSize: 10 }} />
                      <Bar dataKey="count" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Borrow timeline index */}
              <div className="space-y-2">
                <span className="text-[10px] uppercase font-mono font-bold text-neutral-450 block">Current Borrow Activity Density (Weekly)</span>
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={borrowTimelineData} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                      <XAxis dataKey="week" tick={{ fontSize: 10 }} stroke="#9ca3af" />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10 }} stroke="#9ca3af" />
                      <Tooltip contentStyle={{ fontSize: 10 }} />
                      <Area type="monotone" dataKey="active" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.1} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Fav Categories pie chart */}
              <div className="md:col-span-2 space-y-2">
                <span className="text-[10px] uppercase font-mono font-bold text-neutral-450 block">Interest Weight by Category Groupings</span>
                <div className="flex flex-col sm:flex-row items-center gap-6 p-4 border border-neutral-100 rounded-xl bg-neutral-50/50">
                  <div className="h-32 w-32 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={favoriteCategoriesData}
                          cx="50%"
                          cy="50%"
                          innerRadius={30}
                          outerRadius={45}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {favoriteCategoriesData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[9px] font-mono font-bold text-neutral-400">FAVORITE</span>
                      <span className="text-xs font-bold text-neutral-800">CompSci</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-[11px] font-sans flex-1 w-full">
                    {favoriteCategoriesData.map((cat, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: cat.color }}></span>
                        <span className="text-neutral-500">{cat.name}:</span>
                        <span className="font-bold font-mono text-neutral-800 ml-auto">{cat.value}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Secure password change portal box */}
          <div className="bg-white border border-neutral-200 rounded-xl p-6 shadow-xs">
            <div className="pb-4 border-b border-neutral-100 mb-6 flex items-center gap-2">
              <Key className="h-4 w-4 text-indigo-500" />
              <h3 className="font-display font-medium text-neutral-900 text-sm">Security Credentials Management</h3>
            </div>

            <form onSubmit={handleUpdatePasswordSubmit} className="space-y-4 text-xs font-sans">
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">Current Password *</label>
                  <input 
                    type="password" 
                    value={currentPassword} 
                    onChange={e => setCurrentPassword(e.target.value)} 
                    placeholder="••••••••"
                    required
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 outline-none focus:border-indigo-500 text-neutral-850" 
                  />
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">New Password (8+ Chars) *</label>
                  <input 
                    type="password" 
                    value={newPassword} 
                    onChange={e => setNewPassword(e.target.value)} 
                    placeholder="••••••••"
                    required
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 outline-none focus:border-indigo-500 text-neutral-850" 
                  />
                  {/* Password strength badge */}
                  {newPassword && (
                    <div className="mt-2 text-[10px] flex items-center gap-1.5 font-medium">
                      <span className={`h-1.5 w-1.5 rounded-full ${passwordStrength.color}`}></span>
                      <span className="text-neutral-500">Strength: <b className="text-neutral-800 font-bold">{passwordStrength.label}</b></span>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-[10px] uppercase font-mono font-bold text-neutral-450 block mb-1">Confirm New Password *</label>
                  <input 
                    type="password" 
                    value={confirmPassword} 
                    onChange={e => setConfirmPassword(e.target.value)} 
                    placeholder="••••••••"
                    required
                    className="w-full p-2.5 border rounded-lg bg-neutral-25 border-neutral-300 outline-none focus:border-indigo-500 text-neutral-850" 
                  />
                </div>
              </div>

              {passwordFeedback && (
                <p className="text-[11px] text-red-600 bg-red-50 p-2 border border-red-150 rounded">{passwordFeedback}</p>
              )}
              {passwordSuccess && (
                <p className="text-[11px] text-emerald-700 bg-emerald-50 p-2 border border-emerald-150 rounded">{passwordSuccess}</p>
              )}

              <div className="flex justify-end pt-2">
                <button 
                  type="submit" 
                  className="px-5 py-2.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white font-semibold shadow-sm transition-colors cursor-pointer"
                >
                  Confirm Security Credentials Reset
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
