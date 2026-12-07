'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import AdminLayout from '@/components/layout/AdminLayout';
import { dashboardService } from '@/services/dashboard.service';
import { affiliateAdminService, AdminAffiliateOverview } from '@/services/affiliate.service';
import {
  TrendingUp,
  Users,
  BookOpen,
  CheckCircle2,
  Download,
  Loader2,
  Share2,
} from 'lucide-react';

function ReportsContent() {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as any) || 'students';
  const [activeTab, setActiveTab] = useState<'students' | 'classes' | 'subjects' | 'quizzes' | 'affiliates'>(
    initialTab
  );

  const [reportsData, setReportsData] = useState<any>(null);
  const [affiliateData, setAffiliateData] = useState<AdminAffiliateOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadReports() {
      try {
        setIsLoading(true);
        const [data, affData] = await Promise.all([
          dashboardService.getReports(),
          affiliateAdminService.getOverview().catch(() => null),
        ]);
        setReportsData(data);
        setAffiliateData(affData);
      } catch (err) {
        console.error('Failed to load reports from backend:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadReports();
  }, []);

  const handleExportCsv = () => {
    if (activeTab === 'affiliates' && affiliateData?.affiliates) {
      const headers = ['Affiliate ID', 'Name', 'Type', 'Referral Code', 'Rate (%)', 'Referrals', 'Paid Referrals', 'Total Earned (NGN)', 'Status'];
      const rows = affiliateData.affiliates.map((a) => [
        a.affiliateId,
        `"${(a.affiliateType === 'school' && a.schoolName ? a.schoolName : a.fullName).replace(/"/g, '""')}"`,
        a.affiliateType,
        a.referralCode,
        a.commissionRate,
        a.referralsCount,
        a.paidReferralsCount,
        a.totalEarned,
        a.approvalStatus,
      ]);
      const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'kschoolmate-affiliate-performance.csv';
      link.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <AdminLayout
      activeNav="Reports"
      breadcrumbs={[{ label: 'Management', href: '/dashboard' }, { label: 'Reports' }]}
    >
      <div className="space-y-6 max-w-6xl">
        {/* Title Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight">
              Reports & Academic Analytics
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Gain curriculum insights, track student retention, and monitor database metrics.
            </p>
          </div>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export Analytics CSV</span>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 border-b border-gray-200 overflow-x-auto pb-1 scrollbar-none">
          {[
            { id: 'students', label: 'Student Performance', icon: TrendingUp },
            { id: 'classes', label: 'Class Performance', icon: Users },
            { id: 'subjects', label: 'Subject Progress', icon: BookOpen },
            { id: 'quizzes', label: 'Quiz Results', icon: CheckCircle2 },
            { id: 'affiliates', label: 'Affiliate Performance', icon: Share2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'border-[#0D6D62] text-[#0D6D62]'
                    : 'border-transparent text-gray-500 hover:text-gray-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="py-20 flex justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#0D6D62]" />
          </div>
        ) : (
          <>
            {/* Dynamic Tab Body */}
            {activeTab === 'students' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-gray-400 uppercase">Average GPA</div>
                    <div className="text-3xl font-extrabold text-gray-900 mt-1">
                      {reportsData?.overview?.averageGpa || 0} / 4.0
                    </div>
                    <div className="text-xs text-gray-400 mt-1">Based on enrolled student data</div>
                  </div>
                  <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-gray-400 uppercase">
                      Attendance Rate
                    </div>
                    <div className="text-3xl font-extrabold text-[#0D6D62] mt-1">
                      {reportsData?.overview?.attendanceRate || '0%'}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {reportsData?.overview?.totalStudents || 0} students tracked
                    </div>
                  </div>
                  <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-gray-400 uppercase">
                      Honor Roll Students
                    </div>
                    <div className="text-3xl font-extrabold text-amber-600 mt-1">
                      {reportsData?.overview?.honorRollCount || 0}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Verified evaluations</div>
                  </div>
                </div>

                {/* Performance Roster */}
                <div className="bg-white border border-gray-200/90 rounded-2xl p-5 shadow-xs">
                  <h3 className="text-base font-bold text-gray-900 mb-4">Top Performing Students</h3>
                  {reportsData?.topStudents?.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400">
                      No student records found in database.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {reportsData?.topStudents?.map((st: any, i: number) => (
                        <div key={st.id || i} className="py-3 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#0D6D62] font-extrabold text-xs flex items-center justify-center">
                              {st.rank}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-gray-900">{st.name}</div>
                              <div className="text-xs text-gray-400">{st.class}</div>
                            </div>
                          </div>
                          <span className="text-sm font-extrabold text-[#0D6D62]">{st.score}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'classes' && (
              <div className="bg-white border border-gray-200/90 rounded-2xl p-5 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-gray-900">Class Overall Progression</h3>
                {reportsData?.classesProgression?.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-400">
                    No active classes registered in database.
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reportsData?.classesProgression?.map((c: any) => (
                      <div key={c.name} className="p-4 rounded-xl border border-gray-100 bg-[#FAFAFA]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-gray-900 text-sm">{c.name}</span>
                          <span className="text-xs font-bold text-[#0D6D62]">{c.passRate}% Pass Rate</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                          <div
                            className="bg-[#0D6D62] h-2 rounded-full"
                            style={{ width: `${c.passRate}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-gray-400 mt-2">
                          <span>{c.lessonsCompleted} Lessons completed</span>
                          <span>{c.teachers} Assigned instructors</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'subjects' && (
              <div className="bg-white border border-gray-200/90 rounded-2xl p-5 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-gray-900">Curriculum Completion by Subject</h3>
                {reportsData?.subjectsCoverage?.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-400">
                    No subjects found in database.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {reportsData?.subjectsCoverage?.map((sub: any) => (
                      <div key={sub.name} className="p-4 rounded-xl border border-gray-100 bg-[#FAFBFB]">
                        <h4 className="font-bold text-gray-900 text-sm">{sub.name}</h4>
                        <div className="text-2xl font-extrabold text-[#0D6D62] mt-1">{sub.coverage}</div>
                        <div className="text-xs text-gray-400 mt-0.5">
                          {sub.hours} classroom lecture hours logged
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'quizzes' && (
              <div className="bg-white border border-gray-200/90 rounded-2xl p-5 shadow-xs space-y-4">
                <h3 className="text-base font-bold text-gray-900">Quiz & Test Outcomes</h3>
                {reportsData?.quizzesOutcomes?.length === 0 ? (
                  <div className="py-8 text-center text-xs text-gray-400">
                    No quiz tests found in database.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {reportsData?.quizzesOutcomes?.map((q: any) => (
                      <div key={q.id} className="py-3.5 flex items-center justify-between">
                        <div>
                          <span className="font-bold text-gray-900 text-sm">{q.quiz}</span>
                          <div className="text-xs text-gray-400 mt-0.5">{q.taken} Pupils took exam</div>
                        </div>
                        <div className="text-right">
                          <span className="text-sm font-extrabold text-[#0D6D62]">{q.pass} pass</span>
                          <div className="text-xs text-gray-500">Avg {q.avgScore}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'affiliates' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-gray-400 uppercase">Total Affiliates</div>
                    <div className="text-3xl font-extrabold text-gray-900 mt-1">
                      {affiliateData?.summary.totalAffiliates ?? 0}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {affiliateData?.summary.individualAffiliates ?? 0} Individual • {affiliateData?.summary.schoolAffiliates ?? 0} School
                    </div>
                  </div>
                  <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-gray-400 uppercase">Total Referrals</div>
                    <div className="text-3xl font-extrabold text-[#0D6D62] mt-1">
                      {affiliateData?.summary.totalReferrals ?? 0}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      Attributed signups via referral codes
                    </div>
                  </div>
                  <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-gray-400 uppercase">Commissions Earned</div>
                    <div className="text-3xl font-extrabold text-gray-900 mt-1">
                      ₦{(affiliateData?.summary.totalCommissionsEarned ?? 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      Paid manually: ₦{(affiliateData?.summary.totalPaidOut ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="bg-white border border-amber-200 rounded-2xl p-5 shadow-2xs">
                    <div className="text-xs font-semibold text-amber-700 uppercase">Pending Manual Payouts</div>
                    <div className="text-3xl font-extrabold text-amber-600 mt-1">
                      ₦{(affiliateData?.summary.pendingWithdrawalsAmount ?? 0).toLocaleString()}
                    </div>
                    <div className="text-xs text-amber-700 mt-1">
                      {affiliateData?.summary.pendingWithdrawalsCount ?? 0} requests awaiting transfer
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-gray-200/90 rounded-2xl p-5 shadow-xs">
                  <h3 className="text-base font-bold text-gray-900 mb-4">Top Performing Affiliates</h3>
                  {!affiliateData?.affiliates?.length ? (
                    <div className="py-8 text-center text-xs text-gray-400">
                      No affiliate performance data recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {[...affiliateData.affiliates]
                        .sort((a, b) => (b.totalEarned || 0) - (a.totalEarned || 0))
                        .slice(0, 10)
                        .map((aff, idx) => (
                          <div key={aff._id} className="py-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#0D6D62] font-extrabold text-xs flex items-center justify-center">
                                #{idx + 1}
                              </div>
                              <div>
                                <div className="text-sm font-bold text-gray-900">
                                  {aff.affiliateType === 'school' && aff.schoolName ? aff.schoolName : aff.fullName}
                                </div>
                                <div className="text-xs text-gray-400">
                                  Code: <span className="font-mono text-[#0D6D62]">{aff.referralCode}</span> • {aff.referralsCount} referrals ({aff.paidReferralsCount} paid)
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="text-sm font-extrabold text-[#0D6D62]">
                                ₦{(aff.totalEarned || 0).toLocaleString()}
                              </span>
                              <div className="text-[11px] text-gray-400">{aff.commissionRate}% rate</div>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AdminLayout>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA]">
          <div className="w-8 h-8 border-4 border-[#0D6D62] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
