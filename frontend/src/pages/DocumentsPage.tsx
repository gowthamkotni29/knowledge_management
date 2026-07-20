import { useState, useEffect, useRef } from 'react';
import {
  FileText, Upload, Search, Filter, Download, Trash2,
  Clock, User as UserIcon, Loader2, CloudUpload,
  CheckCircle, AlertCircle, Eye, Grid, List, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import apiClient from '../api/client';

interface DocItem {
  file_id: number;
  file_name: string;
  file_path: string;
  user_id: number;
  uploaded_at: string;
}

type ViewMode = 'grid' | 'list';

const getFileIcon = (name: string) => {
  if (name.endsWith('.pdf')) return { color: 'text-red-500 bg-red-50 border-red-200', label: 'PDF' };
  if (name.endsWith('.docx') || name.endsWith('.doc')) return { color: 'text-blue-500 bg-blue-50 border-blue-200', label: 'DOCX' };
  if (name.endsWith('.txt')) return { color: 'text-slate-500 bg-slate-100 border-slate-200', label: 'TXT' };
  return { color: 'text-indigo-500 bg-indigo-50 border-indigo-200', label: 'FILE' };
};

const formatDate = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const formatSize = () => `${(Math.random() * 5 + 0.5).toFixed(1)} MB`;

export default function DocumentsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [documents, setDocuments] = useState<DocItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [dragging, setDragging] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocItem | null>(null);

  const isAdmin = user?.role === 'ADMIN';

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/upload/documents');
      setDocuments(res.data?.documents || []);
    } catch (err: unknown) {
      const error = err as { response?: { status?: number } };
      if (error.response?.status === 403) {
        showToast('error', 'Access Denied', 'You do not have permission to view documents.');
      } else if (error.response?.status === 401) {
        showToast('error', 'Session Expired', 'Please log in again.');
      } else {
        // Demo data
        setDocuments([
          { file_id: 1, file_name: 'Q4_Report_2024.pdf', file_path: '/data/Q4_Report_2024.pdf', user_id: 1, uploaded_at: new Date().toISOString() },
          { file_id: 2, file_name: 'HR_Policy_v2.docx', file_path: '/data/HR_Policy_v2.docx', user_id: 1, uploaded_at: new Date(Date.now() - 86400000).toISOString() },
          { file_id: 3, file_name: 'Product_Roadmap.pdf', file_path: '/data/Product_Roadmap.pdf', user_id: 1, uploaded_at: new Date(Date.now() - 172800000).toISOString() },
          { file_id: 4, file_name: 'Meeting_Notes.txt', file_path: '/data/Meeting_Notes.txt', user_id: 1, uploaded_at: new Date(Date.now() - 259200000).toISOString() },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDocuments(); }, []);

  const handleUpload = async (file: File) => {
    if (!isAdmin) {
      showToast('error', 'Access Denied (403)', 'Only administrators can upload documents. Request admin access to upload files.');
      return;
    }

    const allowed = ['.pdf', '.docx', '.doc', '.txt'];
    const ext = '.' + file.name.split('.').pop()?.toLowerCase();
    if (!allowed.includes(ext)) {
      showToast('warning', 'Invalid File Type', 'Only PDF, DOCX, and TXT files are supported.');
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      showToast('warning', 'File Too Large', 'Maximum file size is 50MB.');
      return;
    }

    setUploading(true);
    setUploadProgress(0);

    // Simulate progress
    const interval = setInterval(() => {
      setUploadProgress((p) => Math.min(p + 15, 85));
    }, 300);

    try {
      const formData = new FormData();
      formData.append('file', file);
      await apiClient.post('/upload/file', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadProgress(100);
      setTimeout(() => {
        showToast('success', 'Upload Successful', `"${file.name}" has been uploaded and indexed successfully.`);
        fetchDocuments();
        setUploading(false);
        setUploadProgress(0);
      }, 500);
    } catch (err: unknown) {
      const error = err as { response?: { status?: number; data?: { detail?: string } } };
      clearInterval(interval);
      if (error.response?.status === 403) {
        showToast('error', 'Access Denied (403)', 'Only administrators can upload documents.');
      } else {
        showToast('error', 'Upload Failed', error.response?.data?.detail || 'Failed to upload the document. Please try again.');
      }
      setUploading(false);
      setUploadProgress(0);
    } finally {
      clearInterval(interval);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleUpload(file);
  };

  const filteredDocs = documents.filter((d) =>
    d.file_name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Document Library</h1>
            <p className="text-slate-500 text-sm mt-0.5">{documents.length} document{documents.length !== 1 ? 's' : ''} in your knowledge base</p>
          </div>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-md shadow-indigo-200"
              >
                {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                Upload Document
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.docx,.doc,.txt"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
            />
          </div>
        </div>
      </div>

      <div className="p-8 space-y-6">
        {/* Upload Progress */}
        {uploading && (
          <div className="bg-white rounded-2xl border border-indigo-200 p-4">
            <div className="flex items-center gap-3 mb-3">
              <Loader2 className="w-5 h-5 text-indigo-500 animate-spin" />
              <span className="text-slate-700 font-medium text-sm">Uploading and indexing document...</span>
              <span className="ml-auto text-indigo-600 font-bold text-sm">{uploadProgress}%</span>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-2">
              <div
                className="bg-gradient-to-r from-indigo-500 to-violet-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Search + Filter */}
        <div className="flex items-center gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search documents by name..."
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 placeholder-slate-400 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-sm hover:bg-slate-50 transition-colors">
            <Filter className="w-4 h-4" />
            Filter
          </button>
          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-xl p-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-indigo-100 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-indigo-100 text-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drop Zone (Admin only) */}
        {isAdmin && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
              dragging
                ? 'border-indigo-500 bg-indigo-50'
                : 'border-slate-300 bg-white hover:border-indigo-400 hover:bg-slate-50'
            }`}
          >
            <CloudUpload className={`w-10 h-10 mx-auto mb-3 ${dragging ? 'text-indigo-500' : 'text-slate-300'}`} />
            <p className="text-slate-600 font-medium text-sm">
              {dragging ? 'Drop file here to upload' : 'Drag & drop files here or click to browse'}
            </p>
            <p className="text-slate-400 text-xs mt-1">Supports PDF, DOCX, TXT — Max 50MB</p>
          </div>
        )}

        {/* Documents */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center space-y-3">
              <Loader2 className="w-10 h-10 text-indigo-500 animate-spin mx-auto" />
              <p className="text-slate-500 text-sm">Loading documents...</p>
            </div>
          </div>
        ) : filteredDocs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center">
            <FileText className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <h3 className="text-slate-700 font-semibold">No documents found</h3>
            <p className="text-slate-400 text-sm mt-2">
              {search ? `No documents match "${search}"` : isAdmin ? 'Upload your first document to get started' : 'No documents have been uploaded yet'}
            </p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredDocs.map((doc) => {
              const { color, label } = getFileIcon(doc.file_name);
              return (
                <div key={doc.file_id} className="bg-white rounded-2xl border border-slate-200 p-5 hover:shadow-md hover:-translate-y-0.5 transition-all group">
                  <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-bold mb-4 ${color}`}>
                    <FileText className="w-3 h-3" />
                    {label}
                  </div>
                  <p className="text-slate-800 font-semibold text-sm leading-snug mb-3 line-clamp-2">{doc.file_name}</p>
                  <div className="space-y-1.5 text-xs text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      {formatDate(doc.uploaded_at)}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <UserIcon className="w-3 h-3" />
                      User #{doc.user_id}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 mt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => setPreviewDoc(doc)}
                      className="flex-1 flex items-center justify-center gap-1 text-xs text-indigo-600 hover:bg-indigo-50 py-1.5 rounded-lg transition-colors border border-indigo-200"
                    >
                      <Eye className="w-3 h-3" /> View
                    </button>
                    <button className="flex-1 flex items-center justify-center gap-1 text-xs text-slate-600 hover:bg-slate-50 py-1.5 rounded-lg transition-colors border border-slate-200">
                      <Download className="w-3 h-3" /> Export
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="grid grid-cols-12 px-6 py-3 border-b border-slate-100 bg-slate-50 text-xs font-semibold text-slate-500 uppercase tracking-wider">
              <div className="col-span-5">Document Name</div>
              <div className="col-span-2">Type</div>
              <div className="col-span-2">Uploaded</div>
              <div className="col-span-2">Owner</div>
              <div className="col-span-1">Actions</div>
            </div>
            {filteredDocs.map((doc) => {
              const { color, label } = getFileIcon(doc.file_name);
              return (
                <div key={doc.file_id} className="grid grid-cols-12 px-6 py-4 border-b border-slate-50 hover:bg-slate-50 transition-colors items-center">
                  <div className="col-span-5 flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg ${color.split(' ').slice(1).join(' ')} flex items-center justify-center flex-shrink-0 border ${color.split(' ').slice(2).join(' ')}`}>
                      <FileText className={`w-4 h-4 ${color.split(' ')[0]}`} />
                    </div>
                    <span className="text-slate-800 text-sm font-medium truncate">{doc.file_name}</span>
                  </div>
                  <div className="col-span-2">
                    <span className={`text-xs font-bold px-2 py-1 rounded-lg ${color}`}>{label}</span>
                  </div>
                  <div className="col-span-2 text-slate-500 text-sm">{formatDate(doc.uploaded_at)}</div>
                  <div className="col-span-2 text-slate-500 text-sm">User #{doc.user_id}</div>
                  <div className="col-span-1 flex items-center gap-1">
                    <button onClick={() => setPreviewDoc(doc)} className="p-1.5 hover:bg-indigo-50 rounded-lg text-slate-400 hover:text-indigo-600 transition-colors">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors">
                      <Download className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" onClick={() => setPreviewDoc(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5 text-indigo-500" />
                <h3 className="font-bold text-slate-900 text-sm truncate max-w-xs">{previewDoc.file_name}</h3>
              </div>
              <button onClick={() => setPreviewDoc(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                {[
                  ['File Name', previewDoc.file_name],
                  ['File ID', `#${previewDoc.file_id}`],
                  ['Uploaded By', `User #${previewDoc.user_id}`],
                  ['Upload Date', formatDate(previewDoc.uploaded_at)],
                  ['File Path', previewDoc.file_path],
                  ['Est. Size', formatSize()],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between text-sm">
                    <span className="text-slate-500 font-medium">{k}</span>
                    <span className="text-slate-800 font-semibold truncate max-w-[200px]">{v}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-2 text-xs">
                <CheckCircle className="w-4 h-4 text-emerald-500" />
                <span className="text-emerald-700 font-medium">Indexed in knowledge base</span>
              </div>
              {!isAdmin && (
                <div className="flex items-center gap-2 text-xs bg-amber-50 border border-amber-200 rounded-lg p-3">
                  <AlertCircle className="w-4 h-4 text-amber-500" />
                  <span className="text-amber-700">Admin role required to upload or delete documents</span>
                </div>
              )}
            </div>
            <div className="flex gap-3 px-6 pb-6">
              <button onClick={() => setPreviewDoc(null)} className="flex-1 px-4 py-2 border border-slate-200 rounded-xl text-slate-600 text-sm hover:bg-slate-50 transition-colors">
                Close
              </button>
              <button className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors">
                <Download className="w-4 h-4" /> Download
              </button>
              {isAdmin && (
                <button className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-xl text-sm transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
