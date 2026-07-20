import { useState, useEffect } from 'react';
import {
  Brain, MessageSquare, FileText, TrendingUp, Activity,
  ArrowRight, Upload, Clock, CheckCircle, Zap, Shield, BarChart2, BookOpen
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiClient from '../api/client';

interface StatsCard {
  label: string;
  value: string;
  icon: React.ElementType;
  color: string;
  bg: string;
  change: string;
}

const staticStats: StatsCard[] = [
  { label: 'Documents', value: '—', icon: FileText, color: 'text-indigo-500', bg: 'bg-indigo-50', change: '' },
  { label: 'AI Chats', value: '24', icon: MessageSquare, color: 'text-violet-500', bg: 'bg-violet-50', change: '+8 today' },
  { label: 'Queries Answered', value: '1,284', icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-50', change: '+12%' },
  { label: 'Avg Response', value: '1.2s', icon: Zap, color: 'text-amber-500', bg: 'bg-amber-50', change: 'Fast' },
];

const features = [
  { icon: Brain, title: 'AI-Powered Search', desc: 'Natural language queries across all your documents', color: 'from-indigo-500 to-violet-500' },
  { icon: Shield, title: 'Secure Storage', desc: 'Enterprise-grade encryption for all your data', color: 'from-blue-500 to-cyan-500' },
  { icon: BarChart2, title: 'Analytics', desc: 'Track usage patterns and knowledge insights', color: 'from-emerald-500 to-teal-500' },
  { icon: BookOpen, title: 'Knowledge Base', desc: 'Centralized repository for your organization', color: 'from-amber-500 to-orange-500' },
];

const recentActivities = [
  { action: 'Document uploaded', name: 'Q4_Report_2024.pdf', time: '2 hours ago', icon: Upload, color: 'text-indigo-500 bg-indigo-50' },
  { action: 'AI Query resolved', name: 'Financial projections query', time: '3 hours ago', icon: MessageSquare, color: 'text-violet-500 bg-violet-50' },
  { action: 'Document indexed', name: 'HR_Policy_v2.docx', time: '5 hours ago', icon: CheckCircle, color: 'text-emerald-500 bg-emerald-50' },
  { action: 'New search pattern', name: 'Product roadmap queries', time: '1 day ago', icon: TrendingUp, color: 'text-blue-500 bg-blue-50' },
];

export default function HomePage() {
  const { user } = useAuth();
  const [docCount, setDocCount] = useState<number | null>(null);
  const [stats, setStats] = useState(staticStats);
  const [greeting, setGreeting] = useState('');

  useEffect(() => {
    const hour = new Date().getHours();
    if (hour < 12) setGreeting('Good morning');
    else if (hour < 18) setGreeting('Good afternoon');
    else setGreeting('Good evening');
  }, []);

  useEffect(() => {
    apiClient.get('/upload/documents')
      .then((res) => {
        const count = res.data?.documents?.length ?? 0;
        setDocCount(count);
        setStats((prev) => prev.map((s) => s.label === 'Documents' ? { ...s, value: count.toString(), change: `${count} total` } : s));
      })
      .catch(() => {
        setDocCount(0);
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {greeting}, <span className="text-indigo-600">{user?.username}</span> 👋
            </h1>
            <p className="text-slate-500 text-sm mt-0.5">Here's what's happening with your knowledge base today.</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-full">
              <Activity className="w-3.5 h-3.5 text-emerald-500" />
              <span className="text-xs text-emerald-700 font-medium">System Online</span>
            </div>
            <div className="flex items-center gap-2 text-slate-500 text-sm">
              <Clock className="w-4 h-4" />
              <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-8 space-y-8">
        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {stats.map(({ label, value, icon: Icon, color, bg, change }) => (
            <div key={label} className="bg-white rounded-2xl p-5 border border-slate-200 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-slate-500 text-xs font-medium mb-2">{label}</p>
                  <p className="text-2xl font-bold text-slate-900">
                    {label === 'Documents' && docCount === null ? (
                      <span className="text-slate-300 animate-pulse">—</span>
                    ) : value}
                  </p>
                  {change && <p className="text-xs text-slate-400 mt-1">{change}</p>}
                </div>
                <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${color}`} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Actions + Features */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Quick Actions */}
          <div className="lg:col-span-1 space-y-4">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">Quick Actions</h2>
            <div className="space-y-3">
              <Link
                to="/chat"
                className="flex items-center gap-4 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 p-4 rounded-2xl text-white transition-all shadow-lg shadow-indigo-200 hover:-translate-y-0.5 group"
              >
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm">Start AI Chat</p>
                  <p className="text-indigo-200 text-xs">Ask anything about your docs</p>
                </div>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </Link>

              <Link
                to="/documents"
                className="flex items-center gap-4 bg-white hover:bg-slate-50 border border-slate-200 p-4 rounded-2xl text-slate-700 transition-all hover:shadow-md hover:-translate-y-0.5 group"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                  <FileText className="w-5 h-5 text-blue-500" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-sm">View Documents</p>
                  <p className="text-slate-400 text-xs">Browse your knowledge base</p>
                </div>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-slate-400" />
              </Link>

              {user?.role === 'ADMIN' && (
                <Link
                  to="/documents"
                  className="flex items-center gap-4 bg-white hover:bg-slate-50 border border-slate-200 p-4 rounded-2xl text-slate-700 transition-all hover:shadow-md hover:-translate-y-0.5 group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center flex-shrink-0">
                    <Upload className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-sm">Upload Document</p>
                    <p className="text-slate-400 text-xs">Add PDF, DOCX, or TXT files</p>
                  </div>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform text-slate-400" />
                </Link>
              )}
            </div>
          </div>

          {/* Features */}
          <div className="lg:col-span-2 space-y-4">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wider">Platform Features</h2>
            <div className="grid grid-cols-2 gap-3">
              {features.map(({ icon: Icon, title, desc, color }) => (
                <div key={title} className="bg-white rounded-2xl p-4 border border-slate-200 hover:shadow-md transition-all hover:-translate-y-0.5">
                  <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center mb-3 shadow-sm`}>
                    <Icon className="w-4 h-4 text-white" />
                  </div>
                  <p className="text-slate-900 font-semibold text-sm">{title}</p>
                  <p className="text-slate-400 text-xs mt-1 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Activity */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-900">Recent Activity</h2>
            <span className="text-xs text-slate-400 font-medium">Last 24 hours</span>
          </div>
          <div className="divide-y divide-slate-50">
            {recentActivities.map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50 transition-colors">
                  <div className={`w-9 h-9 rounded-xl ${item.color} flex items-center justify-center flex-shrink-0`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-700 text-sm font-medium">{item.action}</p>
                    <p className="text-slate-400 text-xs truncate mt-0.5">{item.name}</p>
                  </div>
                  <span className="text-slate-400 text-xs whitespace-nowrap flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {item.time}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
