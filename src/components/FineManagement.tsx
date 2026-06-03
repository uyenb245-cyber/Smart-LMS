import React, { useState, useMemo } from "react";
import { 
  Coins, Search, Filter, Calendar, TrendingUp, DollarSign, ArrowUpDown, ChevronLeft, 
  ChevronRight, CheckCircle2, AlertTriangle, Eye, User, BookOpen, Clock, X, Info, HelpCircle
} from "lucide-react";
import { db } from "../services/db";
import { BorrowRecord, Role } from "../types";

export default function FineManagement() {
  const [trigger, setTrigger] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid" | "waived">("all");
  const [dateFilter, setDateFilter] = useState<"all" | "7d" | "30d" | "this_month">("all");
  
  // Rule Config State
  const [fineLimit, setFineLimit] = useState(() => db.getFineLimit());
  const [isEditingLimit, setIsEditingLimit] = useState(false);
  const [limitInput, setLimitInput] = useState(fineLimit.toString());

  // Async fine collection processing & toast state
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  
  // Sort State
  const [sortField, setSortField] = useState<"name" | "amount" | "date">("date");
  const [sortAsc, setSortAsc] = useState(false);
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modal State
  const [selectedFine, setSelectedFine] = useState<any | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    type: "collect" | "waive";
    item: any;
  } | null>(null);

  const handleCollectClick = (item: any) => {
    console.log("[Fine Management] Collect button captured click for item:", item);
    setConfirmModal({ type: "collect", item });
  };

  const handleWaiveClick = (item: any) => {
    console.log("[Fine Management] Waive button captured click for item:", item);
    setConfirmModal({ type: "waive", item });
  };

  // Raw Database Data
  const rawBorrows = useMemo(() => db.getBorrows(), [trigger]);
  const rawActivities = useMemo(() => db.getActivities(), [trigger]);

  // Derived Fines List
  const finesList = useMemo(() => {
    return rawBorrows
      .map(r => {
        const isOverdue = r.status === "overdue" || (r.status === "borrowed" && new Date(r.dueDate).getTime() < Date.now());
        let amount = r.fineAmount;
        if (isOverdue && amount === 0) {
          const daysLate = Math.max(1, Math.floor((Date.now() - new Date(r.dueDate).getTime()) / (24 * 60 * 60 * 1000)));
          amount = daysLate * 1.5;
        }

        if (amount <= 0) return null;

        // Custom fine reason based on overdue status
        const reason = r.status === "overdue" 
          ? "Unreturned copy overdue accumulation rate fee" 
          : "Late copy return drop penalty";

        const status = r.fineStatus || (r.finePaid ? "paid" : "unpaid");

        return {
          id: r.id,
          userName: r.userName,
          userId: r.userId,
          bookId: r.bookId,
          bookTitle: r.bookTitle,
          amount,
          reason,
          paid: r.finePaid,
          status,
          createdDate: r.returnedAt || r.dueDate,
          dueDate: r.dueDate,
          borrowedAt: r.borrowedAt,
          returnedAt: r.returnedAt,
          record: r
        };
      })
      .filter((f): f is NonNullable<typeof f> => f !== null);
  }, [rawBorrows]);

  // Compute Metrics
  const metrics = useMemo(() => {
    let totalAccumulated = 0;
    let unpaidTotal = 0;
    let paidTotal = 0;
    let waivedTotal = 0;
    let totalRevenue = 0;

    let totalCount = finesList.length;
    let unpaidCount = 0;
    let paidCount = 0;
    let waivedCount = 0;

    finesList.forEach(f => {
      totalAccumulated += f.amount;
      if (f.status === "waived") {
        waivedTotal += f.amount;
        waivedCount++;
      } else if (f.paid || f.status === "paid") {
        paidTotal += f.amount;
        paidCount++;
        totalRevenue += f.amount; // revenue is the sum of paid fines
      } else {
        unpaidTotal += f.amount;
        unpaidCount++;
      }
    });

    return {
      totalSum: totalAccumulated,
      totalCount,
      unpaidSum: unpaidTotal,
      unpaidCount,
      paidSum: paidTotal,
      paidCount,
      waivedSum: waivedTotal,
      waivedCount,
      revenue: totalRevenue
    };
  }, [finesList]);

  // Filter & Search Fines
  const filteredFines = useMemo(() => {
    return finesList.filter(f => {
      // Search filter
      const matchesSearch = f.userName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            f.bookTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            f.id.toLowerCase().includes(searchQuery.toLowerCase());

      // Status filter
      const matchesStatus = statusFilter === "all" || f.status === statusFilter;

      // Date filter
      let matchesDate = true;
      if (dateFilter !== "all") {
        const fineDate = new Date(f.createdDate).getTime();
        const now = Date.now();
        if (dateFilter === "7d") {
          matchesDate = (now - fineDate) <= 7 * 24 * 60 * 60 * 1000;
        } else if (dateFilter === "30d") {
          matchesDate = (now - fineDate) <= 30 * 24 * 60 * 60 * 1000;
        } else if (dateFilter === "this_month") {
          const mCurrent = new Date().getMonth();
          const yCurrent = new Date().getFullYear();
          const fDateObj = new Date(f.createdDate);
          matchesDate = fDateObj.getMonth() === mCurrent && fDateObj.getFullYear() === yCurrent;
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [finesList, searchQuery, statusFilter, dateFilter]);

  // Sorted Fines
  const sortedFines = useMemo(() => {
    return [...filteredFines].sort((a, b) => {
      let comparison = 0;
      if (sortField === "name") {
        comparison = a.userName.localeCompare(b.userName);
      } else if (sortField === "amount") {
        comparison = a.amount - b.amount;
      } else if (sortField === "date") {
        comparison = new Date(a.createdDate).getTime() - new Date(b.createdDate).getTime();
      }
      return sortAsc ? comparison : -comparison;
    });
  }, [filteredFines, sortField, sortAsc]);

  // Pagination Helper
  const paginatedFines = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedFines.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedFines, currentPage]);

  const totalPages = Math.ceil(sortedFines.length / itemsPerPage) || 1;

  const handleSort = (field: "name" | "amount" | "date") => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
    setCurrentPage(1);
  };

  const handlePageChange = (direction: "prev" | "next") => {
    if (direction === "prev" && currentPage > 1) {
      setCurrentPage(c => c - 1);
    } else if (direction === "next" && currentPage < totalPages) {
      setCurrentPage(c => c + 1);
    }
  };

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    // Automatically dismiss the toast after 4 seconds
    setTimeout(() => {
      setToast(prev => prev && prev.message === message ? null : prev);
    }, 4000);
  };

  // Perform physical fine pay collection action at Desk
  const handleCollectFineDirect = async (borrowId: string, finalAmt: number) => {
    if (processingId) return; // Prevent concurrent requests/duplicate clicks
    
    console.log("[Fine Management API Request] Directing Collect Fine update coordinates in backend. REF:", borrowId, "AMT: $", finalAmt);
    setProcessingId(borrowId);
    try {
      // Call the asynchronous mock backend API
      const apiResponse = await db.collectFine(borrowId, finalAmt);
      console.log("[Fine Management API Success] Surcharge settlement database callback received:", apiResponse);
      
      // Show success toast notification
      showToast(`Success! Cash fine payment of $${finalAmt.toFixed(2)} collected successfully.`);
      
      // Trigger list and state refresh automatically
      setTrigger(t => t + 1);
      
      // Settle active selection detail overlay
      if (selectedFine && selectedFine.id === borrowId) {
        setSelectedFine({ 
          ...selectedFine, 
          paid: true, 
          status: "paid",
          record: {
            ...selectedFine.record,
            finePaid: true,
            fineStatus: "paid",
            finePaidAt: new Date().toISOString()
          }
        });
      }
      // Settle confirm modal status
      setConfirmModal(null);
    } catch (err: any) {
      console.error("[Fine Management API Failure] Surcharge settlement error exception:", err);
      // Display robust error toast
      showToast(err.message || "Failed to finalize penalty balance. Please try again.", "error");
    } finally {
      setProcessingId(null);
    }
  };

  // Settle physical fine waiving action
  const handleWaiveFineDirect = (borrowId: string, finalAmt: number) => {
    console.log("[Fine Management API Request] Directing Waive Fine update coordinates in backend. REF:", borrowId);
    try {
      const ok = db.waiveFine(borrowId);
      console.log("[Fine Management API Success] Surcharge waive status response:", ok);
      if (ok) {
        showToast(`Success! Overdue fine of $${finalAmt.toFixed(2)} has been successfully waived.`);
        setTrigger(t => t + 1);
        if (selectedFine && selectedFine.id === borrowId) {
          setSelectedFine({
            ...selectedFine,
            paid: true,
            status: "waived",
            record: {
              ...selectedFine.record,
              finePaid: true,
              fineStatus: "waived",
              finePaidAt: new Date().toISOString()
            }
          });
        }
        // Settle confirm modal status
        setConfirmModal(null);
      } else {
        console.error("[Fine Management Error] waiveFine database routine returned false status.");
        showToast("Error processing waiving clearing details.", "error");
      }
    } catch (err: any) {
      console.error("[Fine Management API Failure] Exception when waiving fine:", err);
      showToast(err.message || "Failed to waive penalty. Please try again.", "error");
    }
  };

  const handleSaveLimit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(limitInput);
    if (isNaN(parsed) || parsed < 0) {
      showToast("Please provide a valid threshold numeric value.", "error");
      return;
    }
    db.saveFineLimit(parsed);
    setFineLimit(parsed);
    setIsEditingLimit(false);
    showToast(`Account restriction fine threshold updated to $${parsed.toFixed(2)}.`);
    setTrigger(t => t + 1);
  };

  // Get Payment History associated with selected fine
  const finePaymentHistory = useMemo(() => {
    if (!selectedFine) return [];
    return rawActivities.filter(act => 
      (act.action === "Collect Fine" || act.action === "Settle Fine" || act.action === "Pay Fine") &&
      (act.details.includes(selectedFine.id) || act.details.toLowerCase().includes(selectedFine.userName.toLowerCase()))
    );
  }, [selectedFine, rawActivities]);

  return (
    <div className="space-y-6 text-left relative" id="fine-management-view">
      {/* Dynamic Toast Actions Feedback */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-in slide-in-from-bottom-5 fade-in duration-300 max-w-sm">
          <div className={`rounded-xl px-4 py-3 shadow-xl flex items-center justify-between gap-3 text-xs font-semibold text-white border ${
            toast.type === "success" 
              ? "bg-emerald-600 border-emerald-500 shadow-emerald-600/10" 
              : "bg-rose-600 border-rose-500 shadow-rose-600/10"
          }`}>
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{toast.message}</span>
            </span>
            <button 
              onClick={() => setToast(null)} 
              className="hover:bg-white/10 p-0.5 rounded transition-colors text-white/80 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-neutral-900 md:text-3xl">Fine Ledger & Collections</h1>
          <p className="text-xs text-neutral-500 mt-1">Audit overdue late return penalties, track billing compliance, and settle member cash accounts.</p>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
        {[
          { 
            label: "Total Registered Fines", 
            value: `$${metrics.totalSum.toFixed(2)}`, 
            sub: `${metrics.totalCount} total penalties`, 
            icon: <Coins className="h-5 w-5 text-indigo-500" />,
            bg: "bg-white border-neutral-200"
          },
          { 
            label: "Outstanding / Unpaid", 
            value: `$${metrics.unpaidSum.toFixed(2)}`, 
            sub: `${metrics.unpaidCount} unpaid dues`, 
            icon: <AlertTriangle className="h-5 w-5 text-amber-500" />,
            bg: "bg-amber-50/40 border-amber-200"
          },
          { 
            label: "Paid & Cleared", 
            value: `$${metrics.paidSum.toFixed(2)}`, 
            sub: `${metrics.paidCount} collections`, 
            icon: <CheckCircle2 className="h-5 w-5 text-emerald-500" />,
            bg: "bg-emerald-50/40 border-emerald-250"
          },
          { 
            label: "Waived Fines", 
            value: `$${metrics.waivedSum.toFixed(2)}`, 
            sub: `${metrics.waivedCount} clearances`, 
            icon: <Coins className="h-5 w-5 text-neutral-400" />,
            bg: "bg-neutral-50 border-neutral-200"
          },
        ].map((met, idx) => (
          <div key={idx} className={`p-5 rounded-xl border flex flex-col justify-between shadow-xs transition-all hover:shadow-sm ${met.bg}`}>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-neutral-550 uppercase font-semibold">{met.label}</span>
              {met.icon}
            </div>
            <div className="mt-4">
              <span className="text-2xl font-bold font-display text-neutral-900 leading-none block">{met.value}</span>
              <p className="text-[10px] text-neutral-450 mt-1">{met.sub}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Account Restrictions Limits Selector */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 bg-white border border-neutral-200 rounded-xl gap-4 shadow-xs">
        <div className="space-y-1">
          <h3 className="font-semibold text-xs text-neutral-800 flex items-center gap-1.5 leading-none">
            <Info className="h-4 w-4 text-indigo-500" /> Member Account Restrictions Limits
          </h3>
          <p className="text-[11px] text-neutral-500 leading-normal">
            Users with unresolved late fines exceeding <b>${fineLimit.toFixed(2)}</b> or who carry <b>active overdue items</b> are restricted from further checkout approvals automatically.
          </p>
        </div>
        <div className="shrink-0">
          {isEditingLimit ? (
            <form onSubmit={handleSaveLimit} className="flex gap-1.5 items-center">
              <span className="text-xs text-neutral-500 font-mono">$</span>
              <input 
                required 
                type="number" 
                step="0.50" 
                min="0"
                value={limitInput} 
                onChange={e => setLimitInput(e.target.value)} 
                className="w-20 border border-neutral-300 rounded-lg py-1 px-2.5 text-xs text-center outline-none bg-neutral-50 font-mono"
              />
              <button type="submit" className="bg-black hover:bg-neutral-850 text-white rounded-lg text-[10px] py-1.5 px-3 font-bold transition-all shadow-sm">Save</button>
              <button type="button" onClick={() => setIsEditingLimit(false)} className="border border-neutral-300 text-neutral-600 rounded-lg text-[10px] py-1.5 px-3 font-semibold hover:bg-neutral-50">Cancel</button>
            </form>
          ) : (
            <button 
              onClick={() => { setLimitInput(fineLimit.toString()); setIsEditingLimit(true); }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-350 hover:bg-neutral-100 bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-700 transition-all shadow-xs cursor-pointer"
            >
              Modify Limit Policy
            </button>
          )}
        </div>
      </div>

      {/* Search and Filters bar */}
      <div className="bg-white border border-neutral-200 rounded-xl p-4 shadow-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Query Bar */}
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-3.5 w-3.5 text-neutral-400" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              placeholder="Search member name, book title or fine identifier UUID..."
              className="pl-9 pr-3 py-2 border border-neutral-300 rounded-lg text-xs bg-neutral-50 w-full outline-none focus:bg-white"
            />
          </div>

          {/* Status Select */}
          <div>
            <select
              value={statusFilter}
              onChange={e => { setStatusFilter(e.target.value as any); setCurrentPage(1); }}
              className="border border-neutral-300 rounded-lg text-xs py-2 px-3 bg-white w-full outline-none"
            >
              <option value="all">All Surcharge Statuses</option>
              <option value="unpaid">Unpaid Outstanding Dues</option>
              <option value="paid">Settled / Paid Charges</option>
              <option value="waived">Waived Surcharges</option>
            </select>
          </div>

          {/* Date Range Select */}
          <div>
            <select
              value={dateFilter}
              onChange={e => { setDateFilter(e.target.value as any); setCurrentPage(1); }}
              className="border border-neutral-300 rounded-lg text-xs py-2 px-3 bg-white w-full outline-none"
            >
              <option value="all">Settle Date: Anytime</option>
              <option value="7d">Incurred Last 7 Days</option>
              <option value="30d">Incurred Last 30 Days</option>
              <option value="this_month">Incurred This Month</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Grid Inventory Table */}
      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-400 font-mono text-[10px] bg-neutral-50/50">
                <th className="py-3 px-4">Fine ID</th>
                <th onClick={() => handleSort("name")} className="py-3 px-4 cursor-pointer hover:bg-neutral-100 select-none">
                  Member Name <ArrowUpDown className="h-3 w-3 inline ml-1" />
                </th>
                <th className="py-3 px-4">Assigned Book Title</th>
                <th className="py-3 px-4">Fine Reason / Category</th>
                <th onClick={() => handleSort("amount")} className="py-3 px-4 text-center cursor-pointer hover:bg-neutral-100 select-none">
                  Amount <ArrowUpDown className="h-3 w-3 inline ml-1" />
                </th>
                <th onClick={() => handleSort("date")} className="py-3 px-4 text-center cursor-pointer hover:bg-neutral-100 select-none">
                  Incurred Date <ArrowUpDown className="h-3 w-3 inline ml-1" />
                </th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {paginatedFines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-neutral-400 font-medium">No matching fine accounts found in archive.</td>
                </tr>
              ) : (
                paginatedFines.map(item => (
                  <tr key={item.id} className="hover:bg-neutral-50/50 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-[10px] text-neutral-400 truncate max-w-[80px]" title={item.id}>
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-neutral-800">{item.userName}</td>
                    <td className="py-3.5 px-4 truncate max-w-[150px]" title={item.bookTitle}>{item.bookTitle}</td>
                    <td className="py-3.5 px-4 text-neutral-500 text-[11px] font-sans">{item.reason}</td>
                    <td className="py-3.5 px-4 text-center font-mono font-bold text-neutral-900">${item.amount.toFixed(2)}</td>
                    <td className="py-3.5 px-4 text-center text-neutral-500 font-mono text-[11px]">{new Date(item.createdDate).toLocaleDateString()}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                        item.status === "paid" 
                          ? "bg-emerald-50 text-emerald-800 border-emerald-250"
                          : item.status === "waived"
                            ? "bg-neutral-100 text-neutral-750 border-neutral-300"
                            : "bg-red-50 text-red-750 border-red-200 animate-pulse"
                      }`}>
                        {item.status === "paid" && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                        {item.status === "waived" && <CheckCircle2 className="h-3 w-3 text-neutral-500" />}
                        {item.status === "unpaid" && <AlertTriangle className="h-3 w-3 text-red-500" />}
                        {item.status === "paid" ? "Paid" : item.status === "waived" ? "Waived" : "Unpaid"}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button 
                          onClick={() => setSelectedFine(item)}
                          className="p-1.5 rounded text-neutral-500 hover:text-black hover:bg-neutral-100 border border-neutral-200 cursor-pointer flex items-center gap-1 text-[10px]"
                          title="View Ledger Details"
                        >
                          <Eye className="h-3.5 w-3.5" /> Details
                        </button>
                        
                        {item.status === "unpaid" && (
                          <>
                            <button 
                              onClick={() => handleCollectClick(item)}
                              disabled={processingId !== null}
                              className={`px-2.5 py-1.5 rounded-lg text-white text-[10px] font-semibold transition-all shadow-xs cursor-pointer flex items-center gap-1 ${
                                processingId === item.id 
                                  ? "bg-emerald-700/80 cursor-not-allowed" 
                                  : processingId !== null
                                    ? "bg-neutral-300 text-neutral-500 cursor-not-allowed border-neutral-200"
                                    : "bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98]"
                              }`}
                            >
                              {processingId === item.id ? (
                                <>
                                  <span className="h-3 w-3 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                                  Settle...
                                </>
                              ) : (
                                "Collect"
                              )}
                            </button>

                            <button 
                              onClick={() => handleWaiveClick(item)}
                              disabled={processingId !== null}
                              className="px-2.5 py-1.5 rounded-lg border border-neutral-300 hover:bg-neutral-105 bg-white text-neutral-700 text-[10px] font-semibold transition-all shadow-xs cursor-pointer"
                            >
                              Waive
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="px-6 py-4 border-t border-neutral-200 bg-neutral-50/55 flex items-center justify-between text-xs text-neutral-500 font-mono">
          <span>Displaying <b>{paginatedFines.length}</b> of <b>{sortedFines.length}</b> overdue ledger accounts.</span>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => handlePageChange("prev")} 
              disabled={currentPage === 1}
              className={`p-1 border border-neutral-300 rounded ${currentPage === 1 ? "opacity-40 cursor-not-allowed" : "hover:bg-neutral-100 cursor-pointer"}`}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span>Page <b>{currentPage}</b> of {totalPages}</span>
            <button 
              onClick={() => handlePageChange("next")}
              disabled={currentPage === totalPages}
              className={`p-1 border border-neutral-300 rounded ${currentPage === totalPages ? "opacity-40 cursor-not-allowed" : "hover:bg-neutral-100 cursor-pointer"}`}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* FINE DETAIL OVERLAY MODAL */}
      {selectedFine && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-lg bg-white rounded-2xl border border-neutral-350 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="px-6 py-4 border-b border-neutral-150 bg-neutral-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coins className="h-5 w-5 text-indigo-500" />
                <h3 className="font-display font-bold text-neutral-900 text-sm">Fine Ledger Report Details</h3>
              </div>
              <button 
                onClick={() => setSelectedFine(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content Viewport */}
            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-left">
              
              {/* Member Block */}
              <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2">
                <span className="text-[9px] font-mono text-indigo-500 font-bold uppercase block tracking-wider">Member Information</span>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Student / Legal Name</span>
                    <span className="font-semibold text-neutral-800">{selectedFine.userName}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Membership Key Index</span>
                    <span className="font-mono text-neutral-600">{selectedFine.userId}</span>
                  </div>
                </div>
              </div>

              {/* Borrow Record Block */}
              <div className="space-y-3 bg-white border border-neutral-200 rounded-xl p-4">
                <span className="text-[9px] font-mono text-indigo-500 font-bold uppercase block tracking-wider">Borrow Session Coordinates</span>
                <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs md:grid-cols-2">
                  <div className="col-span-2">
                    <span className="text-neutral-400 block text-[10px]">Volume Title</span>
                    <span className="font-semibold text-neutral-800 break-words">{selectedFine.bookTitle}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Date Checked Out</span>
                    <span className="font-mono text-neutral-600">{new Date(selectedFine.borrowedAt).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Incurred Return Deadline</span>
                    <span className="font-mono text-red-600">{new Date(selectedFine.dueDate).toLocaleDateString()}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Actual Volume Returned</span>
                    <span className="font-mono text-neutral-600">
                      {selectedFine.returnedAt ? new Date(selectedFine.returnedAt).toLocaleDateString() : "Still Outstanding (Unreturned)"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Balance Block */}
              <div className="bg-neutral-50 border border-neutral-200 Rounded-xl p-4">
                <span className="text-[9px] font-mono text-indigo-500 font-bold uppercase block tracking-wider mb-2">Penal Balance Details</span>
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] text-neutral-450 block">Overdue Penalty Cumulative Surcharge</span>
                    <span className="text-xl font-bold font-display text-neutral-900">${selectedFine.amount.toFixed(2)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-450 block">Payment State</span>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${
                      selectedFine.status === "paid" 
                        ? "bg-emerald-50 text-emerald-800 border-emerald-250"
                        : selectedFine.status === "waived"
                          ? "bg-neutral-100 text-neutral-700 border-neutral-300"
                          : "bg-red-50 text-red-750 border-red-200"
                    }`}>
                      {selectedFine.status === "paid" ? "Paid / Cleared" : selectedFine.status === "waived" ? "Waived / Cleared" : "Unpaid / Active Dues"}
                    </span>
                    {selectedFine.paid && (selectedFine.record?.finePaidAt || selectedFine.finePaidAt) && (
                      <span className="text-[10px] text-neutral-500 block mt-1 font-mono">
                        Cleared: {new Date(selectedFine.record?.finePaidAt || selectedFine.finePaidAt).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Payment History Block */}
              <div className="space-y-2">
                <span className="text-[9px] font-mono text-indigo-500 font-bold uppercase block tracking-wider">Fine Payment Event History Log</span>
                {finePaymentHistory.length === 0 ? (
                  <div className="p-4 border border-dashed border-neutral-200 rounded-xl bg-neutral-50/50 text-center text-xs text-neutral-400 font-sans">
                    <Clock className="h-4 w-4 mx-auto mb-1 text-neutral-300" />
                    No logged ledger payment attempts found for this record yet.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {finePaymentHistory.map((act, index) => (
                      <div key={index} className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs flex justify-between items-start">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-neutral-800 block text-[11px]">{act.action}</span>
                          <span className="text-neutral-500 text-[10px] block leading-relaxed">{act.details}</span>
                        </div>
                        <span className="text-[9px] font-mono text-neutral-400 whitespace-nowrap">
                          {new Date(act.timestamp).toLocaleDateString()} {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer buttons */}
            <div className="px-6 py-4 border-t border-neutral-150 bg-neutral-50 flex justify-end gap-2">
              <button 
                type="button" 
                onClick={() => setSelectedFine(null)} 
                disabled={processingId !== null}
                className="px-4 py-2 text-xs font-semibold border border-neutral-350 bg-white rounded-lg hover:bg-neutral-100 text-neutral-600 transition-colors disabled:opacity-50"
              >
                Close View
              </button>
              
              {selectedFine.status === "unpaid" && (
                <>
                  <button 
                    onClick={() => handleWaiveClick(selectedFine)}
                    disabled={processingId !== null}
                    className="px-4 py-2 text-xs font-semibold border border-neutral-300 hover:bg-neutral-100 bg-white text-neutral-700 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Waive Surcharge
                  </button>

                  <button 
                    onClick={() => handleCollectClick(selectedFine)}
                    disabled={processingId !== null}
                    className={`px-5 py-2 text-xs font-semibold rounded-lg text-white transition-all shadow-sm flex items-center gap-1.5 cursor-pointer ${
                      processingId === selectedFine.id
                        ? "bg-emerald-700/80 cursor-not-allowed"
                        : processingId !== null
                          ? "bg-neutral-300 text-neutral-400 cursor-not-allowed border-neutral-200"
                          : "bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98]"
                    }`}
                  >
                    {processingId === selectedFine.id ? (
                      <>
                        <span className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                        Processing Settle...
                      </>
                    ) : (
                      "Collect Cash Penalty"
                    )}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CONFIRMATION MODAL */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white rounded-2xl border border-neutral-350 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 text-left">
            {/* Header */}
            <div className="px-6 py-4 border-b border-neutral-150 bg-neutral-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className={`h-5 w-5 ${confirmModal.type === 'collect' ? 'text-emerald-500' : 'text-amber-500'}`} />
                <h3 className="font-display font-bold text-neutral-900 text-sm">
                  {confirmModal.type === "collect" ? "Confirm Payment Collection" : "Confirm Fine Waiver"}
                </h3>
              </div>
              <button 
                onClick={() => setConfirmModal(null)}
                className="p-1 rounded-lg text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Content body */}
            <div className="p-6 space-y-4 text-xs">
              <p className="text-neutral-600 leading-relaxed font-sans">
                {confirmModal.type === "collect" 
                  ? "Are you sure you want to authorize desk collection of the outstanding penalty? This will clear the member's borrowing block and log a physical cash/card transaction."
                  : "Are you sure you want to WAIVE the outstanding surcharge? Surcharge waivers will administratively clear the member's account without a financial transaction."}
              </p>

              <div className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl space-y-2.5 font-sans">
                <div className="flex justify-between">
                  <span className="text-neutral-450">Member Name:</span>
                  <span className="font-semibold text-neutral-800">{confirmModal.item.userName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-450">Book Title:</span>
                  <span className="font-semibold text-neutral-800 truncate max-w-[180px]" title={confirmModal.item.bookTitle}>
                    {confirmModal.item.bookTitle}
                  </span>
                </div>
                <div className="flex justify-between border-t border-neutral-200 pt-2">
                  <span className="text-neutral-500 font-semibold">Fine Amount:</span>
                  <span className="font-mono font-bold text-neutral-900">${confirmModal.item.amount.toFixed(2)}</span>
                </div>
              </div>

              {confirmModal.type === "collect" ? (
                <div className="p-3 bg-emerald-50/50 border border-emerald-100 rounded-xl text-[11px] text-emerald-800 flex gap-2">
                  <Info className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span>The collected funds ($<b>{confirmModal.item.amount.toFixed(2)}</b>) will be designated to the desk balance and added immediately to collected statistics.</span>
                </div>
              ) : (
                <div className="p-3 bg-amber-50/50 border border-amber-100 rounded-xl text-[11px] text-amber-800 flex gap-2">
                  <Info className="h-4 w-4 shrink-0 text-amber-600" />
                  <span>This override represents administrative clearance. No cash exchange will be accounted.</span>
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="px-6 py-4 border-t border-neutral-150 bg-neutral-50 flex justify-end gap-2.5">
              <button 
                type="button" 
                onClick={() => setConfirmModal(null)} 
                className="px-4 py-2 text-xs font-semibold border border-neutral-350 bg-white rounded-lg hover:bg-neutral-100 text-neutral-600 transition-colors cursor-pointer"
              >
                Cancel
              </button>

              {confirmModal.type === "collect" ? (
                <button 
                  type="button"
                  onClick={() => handleCollectFineDirect(confirmModal.item.id, confirmModal.item.amount)}
                  disabled={processingId !== null}
                  className="px-5 py-2 text-xs font-semibold rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
                >
                  {processingId !== null ? (
                    <>
                      <span className="h-3.5 w-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      Recording...
                    </>
                  ) : (
                    "Confirm Payment"
                  )}
                </button>
              ) : (
                <button 
                  type="button"
                  onClick={() => handleWaiveFineDirect(confirmModal.item.id, confirmModal.item.amount)}
                  className="px-5 py-2 text-xs font-semibold rounded-lg text-white bg-amber-600 hover:bg-amber-700 transition-colors shadow-sm cursor-pointer"
                >
                  Confirm Waiver
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
