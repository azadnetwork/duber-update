/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  Upload,
  Video,
  Music,
  FileText,
  Settings,
  Download,
  Languages,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Plus,
  ArrowRight,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Sliders,
  Sparkles,
  Loader2,
  Search,
  Youtube,
  Cloud,
  Folder,
  FolderOpen,
  HardDrive,
  CornerLeftUp,
  RefreshCw,
  LogOut,
  Globe,
  Activity,
  Key,
  ExternalLink,
  X,
  Mic,
  Gauge,
  Clock,
  Check,
  Volume2,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import {
  SrtSegment,
  DubbingJob,
  DUBBING_VOICES,
  VOICE_CATEGORIES,
  VoiceCategoryId,
  TARGET_LANGUAGES,
  VoiceName,
} from "./types";
import { TRANSLATIONS, UiLang } from "./i18n";
import { initAuth, googleSignIn, logoutUser } from "./lib/firebase";
import { User } from "firebase/auth";
import { LiveLogViewer } from "./components/LiveLogViewer";

type WizardStep = 1 | 2 | 3 | 4 | 5;
type SourceMode = "none" | "local" | "youtube" | "drive";

function parseTimeToMs(timeStr: string): number {
  const parts = timeStr.trim().replace(".", ",").split(":");
  if (parts.length < 3) return 0;
  const hours = parseInt(parts[0], 10) || 0;
  const minutes = parseInt(parts[1], 10) || 0;
  const secondParts = parts[2].split(",");
  const seconds = parseInt(secondParts[0], 10) || 0;
  const ms = parseInt(secondParts[1], 10) || 0;
  return (hours * 3600 + minutes * 60 + seconds) * 1000 + ms;
}

function formatDuration(ms: number): string {
  if (ms <= 0) return "00:00";
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function calculateWpm(text: string, startTime: string, endTime: string): number {
  const cleanText = text.trim();
  if (!cleanText) return 0;
  const startMs = parseTimeToMs(startTime);
  const endMs = parseTimeToMs(endTime);
  const durationSec = (endMs - startMs) / 1000;
  if (durationSec <= 0) return 0;
  const wordCount = cleanText.split(/\s+/).length;
  return Math.round((wordCount / durationSec) * 60);
}

function getSpeedStatus(wpm: number, isFa: boolean) {
  if (wpm === 0) return null;
  if (wpm <= 110) {
    return {
      label: isFa ? "آهسته و شمرده" : "Slow & Clear",
      color: "text-emerald-400 bg-emerald-950/40 border-emerald-800/30",
      barColor: "bg-emerald-500",
    };
  }
  if (wpm <= 150) {
    return {
      label: isFa ? "طبیعی و روان" : "Natural Pace",
      color: "text-cyan-400 bg-cyan-950/40 border-cyan-800/30",
      barColor: "bg-cyan-500",
    };
  }
  if (wpm <= 180) {
    return {
      label: isFa ? "سریع و متراکم" : "Fast & Dense",
      color: "text-amber-400 bg-amber-950/40 border-amber-800/30",
      barColor: "bg-amber-500",
    };
  }
  return {
    label: isFa ? "بسیار سریع" : "Very Fast",
    color: "text-red-400 bg-red-950/40 border-red-800/30",
    barColor: "bg-red-500",
  };
}

export default function App() {
  // UI Language (FA / EN)
  const [uiLang, setUiLang] = useState<UiLang>(() => {
    const saved = localStorage.getItem("dubber_ui_lang");
    return saved === "en" ? "en" : "fa";
  });
  const isFa = uiLang === "fa";
  const t = TRANSLATIONS[uiLang];

  useEffect(() => {
    localStorage.setItem("dubber_ui_lang", uiLang);
    document.documentElement.lang = uiLang;
    document.documentElement.dir = isFa ? "rtl" : "ltr";
  }, [uiLang, isFa]);

  // Wizard Navigation
  const [step, setStep] = useState<WizardStep>(1);
  const [sourceMode, setSourceMode] = useState<SourceMode>("none");

  // Input Files & Upload States
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [srtFile, setSrtFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [transcribeMessage, setTranscribeMessage] = useState("");
  const [transcribeLogs, setTranscribeLogs] = useState<string[]>([]);
  const [cachedRetryInfo, setCachedRetryInfo] = useState<{ fileId: string; fileName: string } | null>(null);

  // Chunked upload tracking
  const [uploadId, setUploadId] = useState<string | null>(null);
  const [uploadedChunks, setUploadedChunks] = useState<number[]>([]);

  const handleSetMediaFile = (file: File | null) => {
    setMediaFile(file);
    setUploadId(null);
    setUploadedChunks([]);
    setUploadError(null);
  };

  // Active Project State
  const [fileId, setFileId] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [fileType, setFileType] = useState<"video" | "audio">("video");
  const [segments, setSegments] = useState<SrtSegment[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [showDialogues, setShowDialogues] = useState(false);

  // Translation Config & State
  const [targetLanguage, setTargetLanguage] = useState("fa");
  const [translationTone, setTranslationTone] = useState<"auto" | "formal" | "colloquial">("auto");
  const [enableShortening, setEnableShortening] = useState(true);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translationProgress, setTranslationProgress] = useState(0);
  const [translationMessage, setTranslationMessage] = useState("");
  const [translationError, setTranslationError] = useState<string | null>(null);
  const [translationLogs, setTranslationLogs] = useState<string[]>([]);

  // Voice & Dubbing Config
  const [selectedCategory, setSelectedCategory] = useState<VoiceCategoryId>("professional");
  const [selectedVoice, setSelectedVoice] = useState<VoiceName>("cruz");
  const [podcastMode, setPodcastMode] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [keepOriginal, setKeepOriginal] = useState(true);
  const [originalVolume, setOriginalVolume] = useState(0.2);
  const [allowStretch, setAllowStretch] = useState(false);
  const [maxStretch, setMaxStretch] = useState(5);
  const [balanceSpeed, setBalanceSpeed] = useState(false);
  const [maxSpeedFactor, setMaxSpeedFactor] = useState(1.6);

  // Modals
  const [showLiveLogsModal, setShowLiveLogsModal] = useState(false);
  const [customApiKey, setCustomApiKey] = useState<string>(() => {
    return sessionStorage.getItem("gemini_user_api_key") || "";
  });
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState(customApiKey);

  // Rendering & Dubbing Job States
  const [activeJob, setActiveJob] = useState<DubbingJob | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);

  // Secure Media Blob Streaming States with Ref-based cleanup (no stale closure)
  const [mediaBlobUrl, setMediaBlobUrl] = useState<string | null>(null);
  const [isBlobLoading, setIsBlobLoading] = useState(false);
  const [blobLoadError, setBlobLoadError] = useState<string | null>(null);
  const [audioBlobUrl, setAudioBlobUrl] = useState<string | null>(null);
  const mediaBlobUrlRef = useRef<string | null>(null);
  const audioBlobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    mediaBlobUrlRef.current = mediaBlobUrl;
  }, [mediaBlobUrl]);

  useEffect(() => {
    audioBlobUrlRef.current = audioBlobUrl;
  }, [audioBlobUrl]);

  // YouTube & Google Drive State
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [isDriveLoading, setIsDriveLoading] = useState(false);
  const [driveFiles, setDriveFiles] = useState<any[]>([]);
  const [driveSearchQuery, setDriveSearchQuery] = useState("");
  const [driveError, setDriveError] = useState<string | null>(null);

  // Colab Direct Drive Explorer State
  const [colabDriveMode, setColabDriveMode] = useState<"colab" | "oauth">("colab");
  const [colabDrivePath, setColabDrivePath] = useState<string>("");
  const [colabDriveFolders, setColabDriveFolders] = useState<Array<{ name: string; path: string }>>([]);
  const [colabDriveFiles, setColabDriveFiles] = useState<
    Array<{ name: string; path: string; size: number; sizeFormatted: string; isVideo: boolean; isAudio: boolean; ext: string }>
  >([]);
  const [colabDriveParent, setColabDriveParent] = useState<string | null>(null);
  const [isColabDriveMounted, setIsColabDriveMounted] = useState<boolean>(true);
  const [isColabDriveLoading, setIsColabDriveLoading] = useState<boolean>(false);
  const [colabDriveError, setColabDriveError] = useState<string | null>(null);
  const [colabCustomPathInput, setColabCustomPathInput] = useState<string>("");
  const [colabFileSearch, setColabFileSearch] = useState<string>("");

  // Save to Drive
  const [isSavingToDrive, setIsSavingToDrive] = useState<{ [key: string]: boolean }>({});
  const [saveToDriveResult, setSaveToDriveResult] = useState<{ [key: string]: string | null }>({});
  const [lastAutoSavedJobId, setLastAutoSavedJobId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const srtInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Save / Remove API Key
  const handleSaveApiKey = () => {
    const trimmed = apiKeyInput.trim();
    if (trimmed) {
      sessionStorage.setItem("gemini_user_api_key", trimmed);
      setCustomApiKey(trimmed);
    } else {
      sessionStorage.removeItem("gemini_user_api_key");
      setCustomApiKey("");
    }
    setIsApiKeyModalOpen(false);
  };

  const handleRemoveApiKey = () => {
    sessionStorage.removeItem("gemini_user_api_key");
    setCustomApiKey("");
    setApiKeyInput("");
  };

  // Speech speed overview stats for Step 3
  const overviewStats = useMemo(() => {
    if (segments.length === 0) {
      return { count: 0, totalMs: 0, avgWpm: 0, fastCount: 0, translatedCount: 0 };
    }
    let wpmSum = 0;
    let wpmValid = 0;
    let fastCount = 0;
    let translatedCount = 0;
    let maxEndMs = 0;

    for (const seg of segments) {
      const endMs = parseTimeToMs(seg.endTime);
      if (endMs > maxEndMs) maxEndMs = endMs;
      const wpm = calculateWpm(seg.text, seg.startTime, seg.endTime);
      if (wpm > 0) {
        wpmSum += wpm;
        wpmValid++;
      }
      if (wpm > 150) fastCount++;
      if (seg.translatedText && seg.translatedText.trim().length > 0) translatedCount++;
    }

    return {
      count: segments.length,
      totalMs: maxEndMs,
      avgWpm: wpmValid > 0 ? Math.round(wpmSum / wpmValid) : 0,
      fastCount,
      translatedCount,
    };
  }, [segments]);

  const fetchDriveFiles = useCallback(async (token: string, search: string = "") => {
    setIsDriveLoading(true);
    setDriveError(null);
    try {
      let query = `(mimeType contains 'video/' or mimeType contains 'audio/' or mimeType = 'application/octet-stream' or name contains '.mp4' or name contains '.mp3' or name contains '.mkv' or name contains '.wav' or name contains '.avi' or name contains '.ogg' or name contains '.flac') and trashed = false`;
      if (search.trim()) {
        const safeSearch = search.replace(/'/g, "\\'");
        query += ` and name contains '${safeSearch}'`;
      }
      const response = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
          query
        )}&fields=files(id,name,mimeType,size)&pageSize=40&orderBy=modifiedTime desc`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!response.ok) throw new Error(`Google API returned status ${response.status}`);
      const data = await response.json();
      setDriveFiles(data.files || []);
    } catch (err: any) {
      console.error("Error listing Drive files:", err);
      setDriveError(
        isFa
          ? "عدم موفقیت در دریافت لیست فایل‌ها از گوگل درایو. ممکن است نیاز به ورود مجدد باشد."
          : "Failed to list Google Drive files. You may need to sign in again."
      );
    } finally {
      setIsDriveLoading(false);
    }
  }, [isFa]);

  const fetchColabDrive = useCallback(async (dirPath?: string) => {
    setIsColabDriveLoading(true);
    setColabDriveError(null);
    try {
      const queryParam = dirPath ? `?dirPath=${encodeURIComponent(dirPath)}` : "";
      const response = await fetch(`/api/colab-drive/list${queryParam}`);
      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        throw new Error(errJson.error || `Server returned status ${response.status}`);
      }
      const data = await response.json();
      if (!data.success && data.error) setColabDriveError(data.error);
      setIsColabDriveMounted(data.isDriveMounted ?? true);
      setColabDrivePath(data.currentPath || dirPath || "");
      setColabCustomPathInput(data.currentPath || dirPath || "");
      setColabDriveParent(data.parentPath || null);
      setColabDriveFolders(data.folders || []);
      setColabDriveFiles(data.files || []);
    } catch (err: any) {
      console.error("Error listing Colab drive files:", err);
      setColabDriveError(err.message || (isFa ? "خطا در دریافت لیست فایل‌ها." : "Failed to list files."));
    } finally {
      setIsColabDriveLoading(false);
    }
  }, [isFa]);

  useEffect(() => {
    if (sourceMode === "drive" && colabDriveMode === "colab") {
      fetchColabDrive(colabDrivePath || undefined);
    }
  }, [sourceMode, colabDriveMode, fetchColabDrive]);

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setDriveUser(user);
        setDriveToken(token);
        fetchDriveFiles(token);
      },
      () => {
        setDriveUser(null);
        setDriveToken(null);
      }
    );
    return () => unsubscribe();
  }, [fetchDriveFiles]);

  // Shared polling helper for transcription jobs
  const pollTranscribeJob = async (jobId: string) => {
    let isCompleted = false;
    while (!isCompleted) {
      await new Promise((resolve) => setTimeout(resolve, 1800));
      const statusRes = await fetch(`/api/transcribe-status/${jobId}`);
      if (!statusRes.ok) {
        throw new Error(isFa ? "خطا در دریافت وضعیت از سرور." : "Failed to fetch job status.");
      }
      const jobData = await statusRes.json();
      setUploadProgress(jobData.progress || 15);
      setTranscribeMessage(jobData.message || (isFa ? "در حال پردازش..." : "Processing..."));
      if (Array.isArray(jobData.logs)) {
        setTranscribeLogs(jobData.logs);
      }
      if (jobData.cachedFileId) {
        setCachedRetryInfo({
          fileId: jobData.cachedFileId,
          fileName: jobData.cachedFileName || jobData.cachedFileId,
        });
      }

      if (jobData.status === "completed") {
        setFileId(jobData.fileId);
        setFileName(jobData.fileName);
        setFileType(jobData.fileType || "video");
        const sanitizedSegments = (jobData.segments || []).map((seg: any, idx: number) => ({
          ...seg,
          id: idx + 1,
        }));
        setSegments(sanitizedSegments);
        setUploadProgress(100);
        setCachedRetryInfo(null);
        isCompleted = true;
        setStep(3);
      } else if (jobData.status === "failed") {
        throw new Error(jobData.error || jobData.message || (isFa ? "عملیات با خطا مواجه شد." : "Extraction failed."));
      }
    }
  };

  // Retry transcription only (when YouTube video is already cached on server)
  const handleRetryCachedExtraction = async () => {
    if (!cachedRetryInfo) return;
    setStep(2);
    setIsUploading(true);
    setUploadError(null);
    setUploadProgress(20);
    setTranscribeMessage(isFa ? "تلاش مجدد استخراج از فایل ذخیره‌شده..." : "Retrying extraction from cached video...");

    try {
      const res = await fetch("/api/retry-transcribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({
          fileId: cachedRetryInfo.fileId,
          fileName: cachedRetryInfo.fileName,
          apiKey: customApiKey,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Retry failed");
      }
      const { jobId } = await res.json();
      await pollTranscribeJob(jobId);
    } catch (err: any) {
      setUploadError(err.message || (isFa ? "تلاش مجدد ناموفق بود." : "Retry failed."));
    } finally {
      setIsUploading(false);
    }
  };

  // Colab Direct Import
  const handleColabDriveImport = async (targetFilePath: string, targetFileName?: string) => {
    if (!targetFilePath.trim()) return;
    setStep(2);
    setIsUploading(true);
    setUploadError(null);
    setCachedRetryInfo(null);
    setUploadProgress(5);
    setTranscribeMessage(isFa ? "در حال بارگذاری فایل از کولب/درایو..." : "Importing file from Colab/Drive...");
    setTranscribeLogs([`📁 ${targetFilePath}`]);

    try {
      const response = await fetch("/api/colab-drive/import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({
          filePath: targetFilePath.trim(),
          fileName: targetFileName,
          apiKey: customApiKey,
        }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Colab import failed.");
      }
      const { jobId } = await response.json();
      await pollTranscribeJob(jobId);
    } catch (err: any) {
      setUploadError(err.message || "Colab import failed.");
    } finally {
      setIsUploading(false);
    }
  };

  // OAuth Drive Import
  const handleDriveImport = async (file: { id: string; name: string; mimeType: string }) => {
    if (!driveToken) return;
    setStep(2);
    setIsUploading(true);
    setUploadError(null);
    setCachedRetryInfo(null);
    setUploadProgress(5);
    setTranscribeMessage(isFa ? "در حال دریافت فایل از گوگل درایو..." : "Downloading file from Google Drive...");
    setTranscribeLogs([`🌐 ${file.name}`]);

    try {
      const response = await fetch("/api/drive-import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({
          fileId: file.id,
          fileName: file.name,
          mimeType: file.mimeType,
          accessToken: driveToken,
          apiKey: customApiKey,
        }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "Drive import failed.");
      }
      const { jobId } = await response.json();
      await pollTranscribeJob(jobId);
    } catch (err: any) {
      setUploadError(err.message || "Drive import failed.");
    } finally {
      setIsUploading(false);
    }
  };

  // YouTube Import
  const handleYoutubeImport = async () => {
    if (!youtubeUrl.trim()) return;
    setStep(2);
    setIsUploading(true);
    setUploadError(null);
    setCachedRetryInfo(null);
    setUploadProgress(5);
    setTranscribeMessage(isFa ? "در حال بررسی و دانلود ویدیو از یوتیوب..." : "Fetching video from YouTube...");
    setTranscribeLogs([`🎥 ${youtubeUrl.trim()}`]);

    try {
      const response = await fetch("/api/youtube-import", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({ url: youtubeUrl.trim() }),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || "YouTube import failed.");
      }
      const { jobId } = await response.json();
      await pollTranscribeJob(jobId);
    } catch (err: any) {
      setUploadError(err.message || "YouTube import failed.");
    } finally {
      setIsUploading(false);
    }
  };

  // Local Upload & Transcribe
  const handleUploadAndTranscribe = async () => {
    if (!mediaFile) return;
    setStep(2);
    setIsUploading(true);
    setUploadProgress(0);
    setUploadError(null);
    setCachedRetryInfo(null);
    setTranscribeMessage(isFa ? "در حال آماده‌سازی بارگذاری..." : "Preparing upload...");
    setTranscribeLogs([`📤 ${mediaFile.name}`]);

    try {
      const MAX_DIRECT_UPLOAD_SIZE = 15 * 1024 * 1024;
      let jobId: string | null = null;

      let srtText: string | undefined = undefined;
      if (srtFile) {
        srtText = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (e) => resolve((e.target?.result as string) || "");
          reader.onerror = () => reject(new Error("Failed to read SRT file"));
          reader.readAsText(srtFile);
        });
      }

      if (mediaFile.size <= MAX_DIRECT_UPLOAD_SIZE) {
        jobId = await new Promise<string>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", "/api/upload-and-transcribe");
          xhr.timeout = 180000;
          if (customApiKey) xhr.setRequestHeader("x-gemini-api-key", customApiKey);

          const formData = new FormData();
          formData.append("media", mediaFile);
          if (srtFile) formData.append("srt", srtFile);
          if (customApiKey) formData.append("apiKey", customApiKey);

          xhr.upload.onprogress = (event) => {
            if (event.lengthComputable) {
              const progress = Math.round((event.loaded / event.total) * 100);
              setUploadProgress(progress);
              setTranscribeMessage(isFa ? `آپلود فایل: ${progress}%` : `Uploading: ${progress}%`);
            }
          };

          xhr.onload = () => {
            if (xhr.status < 200 || xhr.status >= 300) {
              reject(new Error(`Server error ${xhr.status}`));
              return;
            }
            try {
              const resData = JSON.parse(xhr.responseText);
              if (resData.error) reject(new Error(resData.error));
              else if (resData.jobId) resolve(resData.jobId);
              else reject(new Error("Missing jobId"));
            } catch {
              reject(new Error("Invalid server response"));
            }
          };

          xhr.onerror = () => reject(new Error(isFa ? "خطا در ارتباط با سرور" : "Network error"));
          xhr.ontimeout = () => reject(new Error(isFa ? "زمان آپلود تمام شد" : "Upload timed out"));
          xhr.send(formData);
        });
      } else {
        const CHUNK_SIZE = 2 * 1024 * 1024;
        const totalChunks = Math.ceil(mediaFile.size / CHUNK_SIZE);
        let currentUploadId = uploadId;
        if (!currentUploadId) {
          currentUploadId = `up_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
          setUploadId(currentUploadId);
        }

        const activeUploadedList = [...uploadedChunks];
        for (let chunkIndex = 0; chunkIndex < totalChunks; chunkIndex++) {
          if (activeUploadedList.includes(chunkIndex)) continue;
          const start = chunkIndex * CHUNK_SIZE;
          const end = Math.min(start + CHUNK_SIZE, mediaFile.size);
          const chunkBlob = mediaFile.slice(start, end);

          let chunkSuccess = false;
          let lastChunkError: any = null;
          const maxAttempts = 6;

          for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
              if (attempt > 1) {
                const backoff = Math.min(1000 * Math.pow(2, attempt - 2), 20000);
                await new Promise((r) => setTimeout(r, backoff));
              }
              await new Promise<void>((resolve, reject) => {
                const xhr = new XMLHttpRequest();
                xhr.open("POST", "/api/upload-chunk");
                xhr.timeout = 180000;
                const chunkForm = new FormData();
                chunkForm.append("chunk", chunkBlob, `chunk_${chunkIndex}.bin`);
                chunkForm.append("uploadId", currentUploadId!);
                chunkForm.append("chunkIndex", chunkIndex.toString());
                chunkForm.append("totalChunks", totalChunks.toString());
                chunkForm.append("fileName", mediaFile.name);

                xhr.upload.onprogress = (event) => {
                  if (event.lengthComputable) {
                    const overall = Math.round(
                      ((activeUploadedList.length + event.loaded / event.total) / totalChunks) * 100
                    );
                    setUploadProgress(Math.min(overall, 99));
                    setTranscribeMessage(
                      isFa
                        ? `آپلود بخش ${chunkIndex + 1} از ${totalChunks} (${overall}%)`
                        : `Uploading part ${chunkIndex + 1}/${totalChunks} (${overall}%)`
                    );
                  }
                };

                xhr.onload = () => {
                  if (xhr.status < 200 || xhr.status >= 300) {
                    reject(new Error(`Server error ${xhr.status}`));
                    return;
                  }
                  const resData = JSON.parse(xhr.responseText);
                  if (resData.error) reject(new Error(resData.error));
                  else {
                    activeUploadedList.push(chunkIndex);
                    setUploadedChunks([...activeUploadedList]);
                    resolve();
                  }
                };
                xhr.onerror = () => reject(new Error("Network error"));
                xhr.ontimeout = () => reject(new Error("Chunk timeout"));
                xhr.send(chunkForm);
              });
              chunkSuccess = true;
              break;
            } catch (err) {
              lastChunkError = err;
            }
          }
          if (!chunkSuccess) throw lastChunkError || new Error("Chunk upload failed");
        }

        setUploadProgress(99);
        setTranscribeMessage(isFa ? "یکپارچه‌سازی فایل روی سرور..." : "Merging chunks on server...");
        const mergeRes = await fetch("/api/merge-chunks", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-gemini-api-key": customApiKey,
          },
          body: JSON.stringify({
            uploadId: currentUploadId,
            fileName: mediaFile.name,
            totalChunks,
            srtText,
            apiKey: customApiKey,
          }),
        });
        if (!mergeRes.ok) {
          const errData = await mergeRes.json().catch(() => ({}));
          throw new Error(errData.error || "Merge failed");
        }
        const mergeData = await mergeRes.json();
        jobId = mergeData.jobId;
      }

      if (!jobId) throw new Error("Missing jobId");
      await pollTranscribeJob(jobId);
    } catch (err: any) {
      setUploadError(err.message || "Upload failed");
    } finally {
      setIsUploading(false);
    }
  };

  // Auto-translate all subtitles
  const handleTranslateAllSubtitles = async () => {
    if (segments.length === 0) return;
    setIsTranslating(true);
    setTranslationError(null);
    setTranslationProgress(5);
    setTranslationMessage(isFa ? "راه‌اندازی ترجمه موازی..." : "Starting parallel translation...");
    setTranslationLogs([`🌐 ${segments.length} segments → ${targetLanguage}`]);

    try {
      const startRes = await fetch("/api/start-translation-job", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({
          segments,
          targetLanguage: TARGET_LANGUAGES.find((l) => l.code === targetLanguage)?.name || targetLanguage,
          translationTone,
          enableShortening,
          apiKey: customApiKey,
        }),
      });
      if (!startRes.ok) {
        const errData = await startRes.json().catch(() => ({}));
        throw new Error(errData.error || "Failed to start translation");
      }
      const { jobId } = await startRes.json();

      let isDone = false;
      while (!isDone) {
        await new Promise((r) => setTimeout(r, 1500));
        const pollRes = await fetch(`/api/translation-status/${jobId}`);
        if (!pollRes.ok) throw new Error("Failed to poll translation status");
        const jobData = await pollRes.json();
        setTranslationProgress(jobData.progress || 10);
        setTranslationMessage(jobData.message || "");
        if (Array.isArray(jobData.logs)) setTranslationLogs(jobData.logs);

        if (jobData.status === "completed") {
          const updatedSegments = segments.map((seg, i) => ({
            ...seg,
            translatedText: jobData.segments?.[i]?.text || "",
            id: i + 1,
          }));
          setSegments(updatedSegments);
          setTranslationProgress(100);
          isDone = true;
        } else if (jobData.status === "failed") {
          throw new Error(jobData.error || jobData.message || "Translation failed");
        }
      }
    } catch (err: any) {
      setTranslationError(err.message || "Translation failed");
    } finally {
      setIsTranslating(false);
    }
  };

  // Single segment re-translate
  const handleTranslateSegment = async (index: number) => {
    const segment = segments[index];
    if (!segment || !segment.text.trim()) return;
    try {
      const res = await fetch("/api/translate-srt", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({
          segments: [segment],
          targetLanguage: TARGET_LANGUAGES.find((l) => l.code === targetLanguage)?.name || targetLanguage,
          translationTone,
          enableShortening,
          apiKey: customApiKey,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      const updated = [...segments];
      updated[index] = { ...segment, translatedText: data.segments[0]?.text || "" };
      setSegments(updated);
    } catch (err: any) {
      setTranslationError(err.message || "Failed to translate segment");
    }
  };

  // Start dubbing render
  const handleStartDubbing = async () => {
    if (!fileId) return;
    setStep(5);
    setRenderError(null);

    const finalSegments = segments.map((seg) => ({
      ...seg,
      text: seg.translatedText?.trim() || seg.text,
    }));

    try {
      const res = await fetch("/api/dub", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-gemini-api-key": customApiKey,
        },
        body: JSON.stringify({
          fileId,
          segments: finalSegments,
          voice: selectedVoice,
          targetLanguage,
          podcastMode,
          keepOriginal,
          originalVolume,
          allowStretch,
          maxStretch,
          balanceSpeed,
          maxSpeedFactor,
          apiKey: customApiKey,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Render request failed.");
      }
      const data = await res.json();
      setActiveJob({
        id: data.jobId,
        status: "pending",
        progress: 0,
        message: isFa ? "در صف تولید قرار گرفت..." : "Queued for rendering...",
      });
    } catch (err: any) {
      setRenderError(err.message || "Failed to start rendering.");
    }
  };

  // Poll dubbing status
  useEffect(() => {
    if (!activeJob || activeJob.status === "completed" || activeJob.status === "failed") return;
    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/dub-status/${activeJob.id}`);
        if (!res.ok) return;
        const data: DubbingJob = await res.json();
        setActiveJob(data);
        if (data.status === "completed" || data.status === "failed") {
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Dub poll error:", err);
      }
    }, 1500);
    return () => clearInterval(interval);
  }, [activeJob]);

  const toDownloadEndpoint = (url: string) =>
    url.startsWith("/output/") ? `/api/download-dubbed?file=${encodeURIComponent(url.replace("/output/", ""))}` : url;

  const getFileNameFromUrl = (url: string) => {
    const match = url.match(/[?&]file=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : url.split("/").pop() || "";
  };

  const fetchMediaBlob = useCallback(async (url: string) => {
    setIsBlobLoading(true);
    setBlobLoadError(null);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("html")) throw new Error("Security challenge returned");
      const blob = await res.blob();
      const localUrl = URL.createObjectURL(blob);
      if (mediaBlobUrlRef.current) URL.revokeObjectURL(mediaBlobUrlRef.current);
      setMediaBlobUrl(localUrl);
    } catch (err: any) {
      setBlobLoadError(err.message || "Failed to load media");
    } finally {
      setIsBlobLoading(false);
    }
  }, []);

  const fetchAudioBlob = useCallback(async (url: string) => {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("html")) return;
      const blob = await res.blob();
      const localUrl = URL.createObjectURL(blob);
      if (audioBlobUrlRef.current) URL.revokeObjectURL(audioBlobUrlRef.current);
      setAudioBlobUrl(localUrl);
    } catch (err) {
      console.error("Audio blob error:", err);
    }
  }, []);

  const handleSaveToDrive = useCallback(
    async (fileNameOnServer: string, targetKey: string) => {
      setSaveToDriveResult((prev) => ({ ...prev, [targetKey]: null }));
      let currentToken = driveToken;
      if (!currentToken) {
        try {
          const result = await googleSignIn();
          if (result) {
            currentToken = result.accessToken;
            setDriveUser(result.user);
            setDriveToken(result.accessToken);
          } else return;
        } catch (err: any) {
          setSaveToDriveResult((prev) => ({ ...prev, [targetKey]: err.message }));
          return;
        }
      }
      setIsSavingToDrive((prev) => ({ ...prev, [targetKey]: true }));
      try {
        const res = await fetch("/api/save-to-drive", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ file: fileNameOnServer, accessToken: currentToken }),
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Drive save error");
        }
        const data = await res.json();
        setSaveToDriveResult((prev) => ({
          ...prev,
          [targetKey]: isFa ? `ذخیره شد (ID: ${data.fileId})` : `Saved to Drive (ID: ${data.fileId})`,
        }));
      } catch (err: any) {
        setSaveToDriveResult((prev) => ({ ...prev, [targetKey]: err.message }));
      } finally {
        setIsSavingToDrive((prev) => ({ ...prev, [targetKey]: false }));
      }
    },
    [driveToken, isFa]
  );

  const handleSaveToColabDrive = async (fileNameOnServer: string, targetKey: "main" | "audio") => {
    setIsSavingToDrive((prev) => ({ ...prev, [targetKey]: true }));
    try {
      const res = await fetch("/api/colab-drive/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ file: fileNameOnServer }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Colab Drive save failed");
      setSaveToDriveResult((prev) => ({
        ...prev,
        [targetKey]: isFa ? `ذخیره شد: ${data.savedPath}` : `Saved: ${data.savedPath}`,
      }));
    } catch (err: any) {
      setSaveToDriveResult((prev) => ({ ...prev, [targetKey]: err.message }));
    } finally {
      setIsSavingToDrive((prev) => ({ ...prev, [targetKey]: false }));
    }
  };

  useEffect(() => {
    if (activeJob && activeJob.status === "completed") {
      if (activeJob.resultUrl) fetchMediaBlob(toDownloadEndpoint(activeJob.resultUrl));
      if (activeJob.audioResultUrl) fetchAudioBlob(toDownloadEndpoint(activeJob.audioResultUrl));
      if (driveToken && activeJob.id !== lastAutoSavedJobId) {
        setLastAutoSavedJobId(activeJob.id);
        if (activeJob.resultUrl) handleSaveToDrive(getFileNameFromUrl(activeJob.resultUrl), "main");
        if (activeJob.audioResultUrl) handleSaveToDrive(getFileNameFromUrl(activeJob.audioResultUrl), "audio");
      }
    }
    return () => {
      if (mediaBlobUrlRef.current) URL.revokeObjectURL(mediaBlobUrlRef.current);
      if (audioBlobUrlRef.current) URL.revokeObjectURL(audioBlobUrlRef.current);
    };
  }, [activeJob?.status, activeJob?.id, activeJob?.resultUrl, activeJob?.audioResultUrl, driveToken, lastAutoSavedJobId, fetchMediaBlob, fetchAudioBlob, handleSaveToDrive]);

  const handleReset = () => {
    setStep(1);
    setSourceMode("none");
    setMediaFile(null);
    setSrtFile(null);
    setFileId(null);
    setFileName("");
    setSegments([]);
    setUploadProgress(0);
    setUploadError(null);
    setCachedRetryInfo(null);
    setActiveJob(null);
    setRenderError(null);
    setTranslationLogs([]);
    setTranscribeLogs([]);
    setTranslationError(null);
  };

  const filteredVoices = useMemo(
    () => DUBBING_VOICES.filter((v) => v.category === selectedCategory),
    [selectedCategory]
  );

  const selectedVoiceObj = useMemo(
    () => DUBBING_VOICES.find((v) => v.id === selectedVoice) || DUBBING_VOICES[0],
    [selectedVoice]
  );

  const filteredSegments = useMemo(
    () =>
      segments.filter(
        (s) =>
          s.text.toLowerCase().includes(searchQuery.toLowerCase()) ||
          (s.translatedText && s.translatedText.toLowerCase().includes(searchQuery.toLowerCase()))
      ),
    [segments, searchQuery]
  );

  const activeAllLogs = useMemo(() => {
    if (activeJob?.logs?.length) return activeJob.logs;
    if (translationLogs.length) return translationLogs;
    return transcribeLogs;
  }, [activeJob, translationLogs, transcribeLogs]);

  const stepItems: Array<{ num: WizardStep; label: string }> = [
    { num: 1, label: t.steps.source },
    { num: 2, label: t.steps.extract },
    { num: 3, label: t.steps.translate },
    { num: 4, label: t.steps.voice },
    { num: 5, label: t.steps.render },
  ];

  const canJumpToStep = (target: WizardStep) => {
    if (isUploading || isTranslating) return false;
    if (target === 1) return true;
    if (target === 2) return isUploading || Boolean(uploadError);
    if (target === 3 || target === 4) return Boolean(fileId && segments.length > 0);
    if (target === 5) return Boolean(activeJob);
    return false;
  };

  return (
    <div
      className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col font-sans selection:bg-cyan-500/30"
      dir={isFa ? "rtl" : "ltr"}
    >
      {/* Ambient Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-40 start-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl" />
        <div className="absolute top-1/3 end-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl" />
      </div>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#090c14]/85 backdrop-blur-xl px-4 sm:px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-gradient-to-tr from-cyan-500 to-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-cyan-500/20 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                {t.appTitle}
              </h1>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                {t.appSubtitle}
              </p>
            </div>
          </div>

          {/* Right/Left Controls: Language Toggle, API Key, Live Console, New Project */}
          <div className="flex items-center gap-2 shrink-0">
            {/* FA / EN Switcher */}
            <div
              className="flex items-center bg-[#101522] border border-white/10 rounded-xl p-0.5 text-[11px] font-bold"
              dir="ltr"
            >
              <button
                type="button"
                onClick={() => setUiLang("fa")}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  uiLang === "fa"
                    ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                FA
              </button>
              <button
                type="button"
                onClick={() => setUiLang("en")}
                className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                  uiLang === "en"
                    ? "bg-gradient-to-r from-cyan-500 to-indigo-600 text-white shadow"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                EN
              </button>
            </div>

            {/* Compact API Key Trigger */}
            <button
              type="button"
              onClick={() => {
                setApiKeyInput(customApiKey);
                setIsApiKeyModalOpen(true);
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                customApiKey
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20"
                  : "bg-amber-500/10 border-amber-500/30 text-amber-300 hover:bg-amber-500/20"
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span className="hidden md:inline">
                {customApiKey ? t.apiKeySet : t.apiKeyMissing}
              </span>
            </button>

            {/* Live Console Trigger */}
            <button
              type="button"
              onClick={() => setShowLiveLogsModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#111624] hover:bg-[#192136] text-cyan-300 border border-cyan-500/25 transition-all cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">{t.liveConsole}</span>
              <span className="sm:hidden">{t.liveConsoleShort}</span>
              {(isUploading || isTranslating || (activeJob && ["pending", "processing"].includes(activeJob.status))) && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              )}
            </button>

            {/* New Project */}
            {(fileId || step > 1) && (
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-white/10 transition-all cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.newProject}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Stepper Bar */}
      <div className="relative z-10 border-b border-white/5 bg-[#0a0d16]/70 backdrop-blur-md px-4 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
          {stepItems.map((item) => {
            const active = step === item.num;
            const completed = step > item.num;
            const clickable = canJumpToStep(item.num);
            return (
              <button
                key={item.num}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && setStep(item.num)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  active
                    ? "bg-gradient-to-r from-cyan-500/20 to-indigo-500/20 text-cyan-300 border border-cyan-500/40 shadow-md shadow-cyan-500/10"
                    : completed
                    ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/25 cursor-pointer hover:bg-emerald-500/15"
                    : clickable
                    ? "bg-white/5 text-slate-300 border border-white/10 cursor-pointer hover:bg-white/10"
                    : "bg-transparent text-slate-500 border border-transparent opacity-60 cursor-default"
                }`}
              >
                {completed && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Step Content */}
      <main className="relative z-10 flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col">
        <AnimatePresence mode="wait">
          {/* ================= STEP 1: SOURCE SELECTION ================= */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex-1 flex flex-col justify-center gap-8"
            >
              {sourceMode === "none" ? (
                <>
                  <div className="text-center max-w-2xl mx-auto space-y-3">
                    <h2 className="text-2xl sm:text-4xl font-black tracking-tight bg-gradient-to-r from-white via-cyan-100 to-indigo-200 bg-clip-text text-transparent">
                      {t.heroTitle}
                    </h2>
                    <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
                      {t.heroDesc}
                    </p>
                  </div>

                  {/* 3 Clean Source Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <button
                      type="button"
                      onClick={() => setSourceMode("local")}
                      className="group text-start p-6 rounded-2xl bg-[#0d111c]/90 hover:bg-[#121829] border border-white/10 hover:border-cyan-500/50 transition-all shadow-xl hover:shadow-cyan-500/10 cursor-pointer flex flex-col gap-4"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/25 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Upload className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-white mb-1">{t.sources.localTitle}</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">{t.sources.localDesc}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSourceMode("youtube")}
                      className="group text-start p-6 rounded-2xl bg-[#0d111c]/90 hover:bg-[#121829] border border-white/10 hover:border-red-500/50 transition-all shadow-xl hover:shadow-red-500/10 cursor-pointer flex flex-col gap-4"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-400 border border-red-500/25 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Youtube className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-white mb-1">{t.sources.youtubeTitle}</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">{t.sources.youtubeDesc}</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSourceMode("drive")}
                      className="group text-start p-6 rounded-2xl bg-[#0d111c]/90 hover:bg-[#121829] border border-white/10 hover:border-indigo-500/50 transition-all shadow-xl hover:shadow-indigo-500/10 cursor-pointer flex flex-col gap-4"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-indigo-500/15 text-indigo-400 border border-indigo-500/25 flex items-center justify-center group-hover:scale-110 transition-transform">
                        <Cloud className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="text-base font-extrabold text-white mb-1">{t.sources.driveTitle}</h3>
                        <p className="text-xs text-slate-400 leading-relaxed">{t.sources.driveDesc}</p>
                      </div>
                    </button>
                  </div>
                </>
              ) : (
                <div className="max-w-3xl w-full mx-auto flex flex-col gap-4">
                  <button
                    type="button"
                    onClick={() => setSourceMode("none")}
                    className="self-start flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {isFa ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
                    <span>{t.backToSources}</span>
                  </button>

                  {/* Local Upload Panel */}
                  {sourceMode === "local" && (
                    <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-6 flex flex-col gap-5 shadow-2xl">
                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragging(true);
                        }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragging(false);
                          if (e.dataTransfer.files?.length) {
                            const f = e.dataTransfer.files[0];
                            if (f.name.toLowerCase().endsWith(".srt")) setSrtFile(f);
                            else handleSetMediaFile(f);
                          }
                        }}
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-2xl p-10 text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
                          isDragging
                            ? "border-cyan-400 bg-cyan-500/10"
                            : "border-white/15 bg-[#090c14] hover:border-cyan-500/40"
                        }`}
                      >
                        <input
                          type="file"
                          ref={fileInputRef}
                          className="hidden"
                          accept="video/*,audio/*"
                          onChange={(e) => e.target.files?.[0] && handleSetMediaFile(e.target.files[0])}
                        />
                        <div className="w-14 h-14 rounded-2xl bg-cyan-500/15 text-cyan-400 flex items-center justify-center mb-4 border border-cyan-500/25">
                          <Upload className="w-6 h-6" />
                        </div>
                        <h3 className="text-base font-bold text-white mb-1">
                          {mediaFile ? mediaFile.name : t.dropzoneTitle}
                        </h3>
                        <p className="text-xs text-slate-400 max-w-md">{t.dropzoneHint}</p>
                        {mediaFile && (
                          <div className="mt-4 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-cyan-300 font-mono">
                            {mediaFile.type.startsWith("video/") ? <Video className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                            <span>{(mediaFile.size / (1024 * 1024)).toFixed(2)} MB</span>
                          </div>
                        )}
                      </div>

                      {mediaFile && (
                        <>
                          <div className="border border-white/10 bg-[#090c14] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <h4 className="text-xs font-bold text-slate-200">{t.srtOptionalTitle}</h4>
                              <p className="text-[11px] text-slate-400 mt-0.5">{t.srtOptionalDesc}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => srtInputRef.current?.click()}
                                className="px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-white/10 cursor-pointer"
                              >
                                {srtFile ? srtFile.name : t.chooseSrt}
                              </button>
                              {srtFile && (
                                <button
                                  type="button"
                                  onClick={() => setSrtFile(null)}
                                  className="p-2 text-slate-400 hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                              <input
                                type="file"
                                ref={srtInputRef}
                                className="hidden"
                                accept=".srt"
                                onChange={(e) => e.target.files?.[0] && setSrtFile(e.target.files[0])}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={handleUploadAndTranscribe}
                            className="w-full py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white rounded-xl font-bold text-sm shadow-xl shadow-cyan-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all"
                          >
                            <Sparkles className="w-4 h-4" />
                            <span>{t.startUploadExtract}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* YouTube Import Panel */}
                  {sourceMode === "youtube" && (
                    <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-6 flex flex-col gap-5 shadow-2xl">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl bg-red-500/15 text-red-400 border border-red-500/25 flex items-center justify-center">
                          <Youtube className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-white">{t.sources.youtubeTitle}</h3>
                          <p className="text-xs text-slate-400">{t.sources.youtubeDesc}</p>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-300">{t.youtubeInputLabel}</label>
                        <input
                          type="text"
                          dir="ltr"
                          placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                          value={youtubeUrl}
                          onChange={(e) => setYoutubeUrl(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && handleYoutubeImport()}
                          className="w-full bg-[#090c14] border border-white/15 rounded-xl px-4 py-3 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-red-500 font-mono text-left"
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const text = await navigator.clipboard.readText();
                              if (text) setYoutubeUrl(text.trim());
                            } catch {}
                          }}
                          className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/20 cursor-pointer"
                        >
                          {t.youtubePaste}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleYoutubeImport}
                        disabled={!youtubeUrl.trim()}
                        className="w-full py-3.5 bg-gradient-to-r from-red-600 to-indigo-600 hover:from-red-500 hover:to-indigo-500 text-white rounded-xl font-bold text-sm shadow-xl shadow-red-600/20 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer transition-all"
                      >
                        <Youtube className="w-4 h-4" />
                        <span>{t.youtubeStart}</span>
                      </button>
                    </div>
                  )}

                  {/* Google Drive & Colab Explorer Panel */}
                  {sourceMode === "drive" && (
                    <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-6 flex flex-col gap-4 shadow-2xl">
                      <div className="flex p-1 bg-[#090c14] border border-white/10 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setColabDriveMode("colab")}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            colabDriveMode === "colab"
                              ? "bg-cyan-500 text-slate-950"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          <HardDrive className="w-3.5 h-3.5" />
                          <span>{t.colabExplorer}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setColabDriveMode("oauth")}
                          className={`flex-1 flex items-center justify-center gap-2 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                            colabDriveMode === "oauth"
                              ? "bg-indigo-600 text-white"
                              : "text-slate-400 hover:text-white"
                          }`}
                        >
                          <Cloud className="w-3.5 h-3.5" />
                          <span>{t.googleOauth}</span>
                        </button>
                      </div>

                      {colabDriveMode === "colab" ? (
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#090c14] border border-white/10 rounded-xl p-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold border ${
                                  isColabDriveMounted
                                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                    : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                                }`}
                              >
                                {isColabDriveMounted ? t.driveMounted : t.driveLocalOnly}
                              </span>
                              <span className="text-[11px] text-slate-400 font-mono truncate" dir="ltr">
                                {colabDrivePath || "/content/drive/MyDrive"}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              {colabDriveParent && (
                                <button
                                  type="button"
                                  onClick={() => fetchColabDrive(colabDriveParent)}
                                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-xs rounded-lg flex items-center gap-1 cursor-pointer"
                                >
                                  <CornerLeftUp className="w-3.5 h-3.5" />
                                  <span>{t.parentFolder}</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => fetchColabDrive(colabDrivePath || undefined)}
                                className="p-1.5 bg-slate-800 hover:bg-slate-700 rounded-lg cursor-pointer"
                              >
                                <RefreshCw className={`w-3.5 h-3.5 ${isColabDriveLoading ? "animate-spin text-cyan-400" : ""}`} />
                              </button>
                            </div>
                          </div>

                          {/* Quick Locations */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="text-slate-400 font-semibold">{t.quickPaths}</span>
                            <button
                              type="button"
                              onClick={() => fetchColabDrive("/content/drive/MyDrive")}
                              className="px-2.5 py-1 bg-[#121726] hover:bg-cyan-950/60 border border-white/10 rounded-lg text-slate-300 cursor-pointer flex items-center gap-1"
                            >
                              <Folder className="w-3 h-3 text-cyan-400" />
                              <span>MyDrive</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => fetchColabDrive("/content")}
                              className="px-2.5 py-1 bg-[#121726] hover:bg-slate-800 border border-white/10 rounded-lg text-slate-300 cursor-pointer flex items-center gap-1"
                            >
                              <HardDrive className="w-3 h-3 text-slate-400" />
                              <span>/content</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => fetchColabDrive("uploads")}
                              className="px-2.5 py-1 bg-[#121726] hover:bg-slate-800 border border-white/10 rounded-lg text-slate-300 cursor-pointer flex items-center gap-1"
                            >
                              <FolderOpen className="w-3 h-3 text-purple-400" />
                              <span>uploads</span>
                            </button>
                          </div>

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const p = colabCustomPathInput.trim();
                              if (!p) return;
                              if (/\.(mp4|mkv|avi|mov|webm|mp3|wav|m4a|flac|aac)$/i.test(p)) {
                                handleColabDriveImport(p);
                              } else {
                                fetchColabDrive(p);
                              }
                            }}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              dir="ltr"
                              value={colabCustomPathInput}
                              onChange={(e) => setColabCustomPathInput(e.target.value)}
                              placeholder="/content/drive/MyDrive/video.mp4"
                              className="flex-1 bg-[#090c14] border border-white/15 rounded-xl px-3.5 py-2 text-xs font-mono text-left"
                            />
                            <button
                              type="submit"
                              className="px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs rounded-xl cursor-pointer"
                            >
                              {t.goToPath}
                            </button>
                          </form>

                          {colabDriveError && (
                            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs">
                              {colabDriveError}
                            </div>
                          )}

                          {colabDriveFiles.length > 3 && (
                            <input
                              type="text"
                              value={colabFileSearch}
                              onChange={(e) => setColabFileSearch(e.target.value)}
                              placeholder={t.filterFiles}
                              className="w-full bg-[#090c14] border border-white/15 rounded-xl px-3.5 py-2 text-xs"
                            />
                          )}

                          <div className="border border-white/10 bg-[#090c14] rounded-xl max-h-72 overflow-y-auto">
                            {isColabDriveLoading ? (
                              <div className="py-10 flex justify-center">
                                <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
                              </div>
                            ) : colabDriveFolders.length === 0 && colabDriveFiles.length === 0 ? (
                              <div className="py-10 text-center text-xs text-slate-500">{t.emptyFolder}</div>
                            ) : (
                              <div className="divide-y divide-white/5">
                                {colabDriveFolders.length > 0 && (
                                  <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                    {colabDriveFolders.map((folder) => (
                                      <button
                                        key={folder.path}
                                        type="button"
                                        onClick={() => fetchColabDrive(folder.path)}
                                        className="flex items-center gap-2 p-2 rounded-lg bg-[#111624] hover:bg-cyan-950/50 border border-white/5 text-start cursor-pointer"
                                      >
                                        <Folder className="w-4 h-4 text-cyan-400 shrink-0" />
                                        <span className="text-xs truncate">{folder.name}</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                                {colabDriveFiles
                                  .filter((f) => !colabFileSearch.trim() || f.name.toLowerCase().includes(colabFileSearch.toLowerCase()))
                                  .map((file) => (
                                    <div key={file.path} className="flex items-center justify-between gap-3 p-3 hover:bg-white/5">
                                      <div className="flex items-center gap-3 min-w-0">
                                        <div className="p-2 rounded-lg bg-slate-900 border border-white/10 shrink-0">
                                          {file.isVideo ? <Video className="w-4 h-4 text-cyan-400" /> : <Music className="w-4 h-4 text-purple-400" />}
                                        </div>
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-slate-200 truncate">{file.name}</p>
                                          <p className="text-[10px] text-slate-500 font-mono">
                                            {file.ext.replace(".", "").toUpperCase()} • {file.sizeFormatted}
                                          </p>
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleColabDriveImport(file.path, file.name)}
                                        className="px-3.5 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold text-xs rounded-xl shrink-0 cursor-pointer"
                                      >
                                        {t.selectAndDub}
                                      </button>
                                    </div>
                                  ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : !driveUser ? (
                        <div className="py-8 text-center flex flex-col items-center gap-4">
                          <p className="text-xs text-slate-400 max-w-md leading-relaxed">{t.oauthDesc}</p>
                          <button
                            type="button"
                            onClick={async () => {
                              setIsDriveLoading(true);
                              setDriveError(null);
                              try {
                                const res = await googleSignIn();
                                if (res) {
                                  setDriveUser(res.user);
                                  setDriveToken(res.accessToken);
                                  fetchDriveFiles(res.accessToken);
                                }
                              } catch (err: any) {
                                setDriveError(err.message);
                              } finally {
                                setIsDriveLoading(false);
                              }
                            }}
                            className="px-5 py-3 bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs rounded-xl cursor-pointer"
                          >
                            {t.signInGoogle}
                          </button>
                          {driveError && <p className="text-xs text-red-400">{driveError}</p>}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between bg-[#090c14] border border-white/10 rounded-xl px-4 py-2.5">
                            <span className="text-xs font-bold">{driveUser.displayName || driveUser.email}</span>
                            <button
                              type="button"
                              onClick={async () => {
                                await logoutUser();
                                setDriveUser(null);
                                setDriveToken(null);
                                setDriveFiles([]);
                              }}
                              className="text-xs text-red-400 flex items-center gap-1 cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5" />
                              <span>{t.signOut}</span>
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={driveSearchQuery}
                              onChange={(e) => setDriveSearchQuery(e.target.value)}
                              placeholder={t.searchDrive}
                              className="flex-1 bg-[#090c14] border border-white/15 rounded-xl px-3.5 py-2 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => driveToken && fetchDriveFiles(driveToken, driveSearchQuery)}
                              className="px-4 bg-slate-800 rounded-xl text-xs font-bold cursor-pointer"
                            >
                              {t.searchBtn}
                            </button>
                          </div>
                          <div className="border border-white/10 bg-[#090c14] rounded-xl max-h-64 overflow-y-auto divide-y divide-white/5">
                            {driveFiles.map((file) => (
                              <div key={file.id} className="flex items-center justify-between p-3">
                                <span className="text-xs font-semibold truncate">{file.name}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDriveImport(file)}
                                  className="px-3.5 py-1.5 bg-cyan-500 text-slate-950 font-bold text-xs rounded-lg cursor-pointer shrink-0"
                                >
                                  {t.selectAndDub}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* ================= STEP 2: EXTRACTION PROGRESS ================= */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="max-w-3xl w-full mx-auto bg-[#0d111c] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col gap-5 shadow-2xl"
            >
              <div className="flex flex-col items-center text-center gap-3">
                {uploadError ? (
                  <div className="w-12 h-12 rounded-2xl bg-red-500/15 text-red-400 border border-red-500/30 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                ) : (
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin" />
                  </div>
                )}
                <h2 className="text-lg font-extrabold text-white">
                  {uploadError ? t.extractionFailedTitle : t.extractingTitle}
                </h2>
                <p className="text-xs text-slate-400 max-w-md">{t.extractingSubtitle}</p>
              </div>

              {!uploadError && (
                <div className="space-y-2">
                  <div className="w-full bg-[#090c14] h-2.5 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="bg-gradient-to-r from-cyan-500 to-indigo-600 h-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{transcribeMessage}</span>
                    <span className="font-mono font-bold text-cyan-400">{uploadProgress}%</span>
                  </div>
                </div>
              )}

              {uploadError && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs space-y-3">
                  <p className="font-semibold">{uploadError}</p>
                  <div className="flex flex-wrap gap-2">
                    {cachedRetryInfo && (
                      <button
                        type="button"
                        onClick={handleRetryCachedExtraction}
                        className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold rounded-xl cursor-pointer"
                      >
                        {t.retryExtractionOnly}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold rounded-xl cursor-pointer"
                    >
                      {t.backToStep1}
                    </button>
                  </div>
                </div>
              )}

              <LiveLogViewer
                logs={transcribeLogs}
                stageName={isFa ? "استخراج" : "Extraction"}
                isProcessing={isUploading}
                defaultExpanded={true}
                uiLang={uiLang}
              />
            </motion.div>
          )}

          {/* ================= STEP 3: PREVIEW STATS & TRANSLATE ================= */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex flex-col gap-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-white">{t.previewTitle}</h2>
                  <p className="text-xs text-slate-400 mt-1">{t.previewSubtitle}</p>
                </div>
                <span className="text-xs font-mono bg-[#0d111c] border border-white/10 px-3 py-1.5 rounded-xl text-cyan-300 truncate max-w-xs">
                  {fileName}
                </span>
              </div>

              {/* Overview Stats Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <FileText className="w-4 h-4 text-cyan-400" />
                    <span>{t.statSegments}</span>
                  </div>
                  <p className="text-2xl font-black text-white font-mono">{overviewStats.count}</p>
                </div>

                <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <Clock className="w-4 h-4 text-indigo-400" />
                    <span>{t.statDuration}</span>
                  </div>
                  <p className="text-2xl font-black text-white font-mono">{formatDuration(overviewStats.totalMs)}</p>
                </div>

                <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <Gauge className="w-4 h-4 text-emerald-400" />
                    <span>{t.statAvgWpm}</span>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <p className="text-2xl font-black text-white font-mono">{overviewStats.avgWpm}</p>
                    <span className="text-[11px] text-slate-400">{t.wpmUnit}</span>
                  </div>
                </div>

                <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-4">
                  <div className="flex items-center gap-2 text-xs text-slate-400 mb-1.5">
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    <span>{t.statFastCount}</span>
                  </div>
                  <p className={`text-2xl font-black font-mono ${overviewStats.fastCount > 0 ? "text-amber-400" : "text-emerald-400"}`}>
                    {overviewStats.fastCount}
                  </p>
                </div>
              </div>

              {overviewStats.fastCount > 0 && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3 text-xs">
                  <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-200">{t.fastWarningTitle}</p>
                    <p className="text-slate-300 mt-1">{t.fastWarningDesc}</p>
                  </div>
                </div>
              )}

              {/* Translation Controls Card */}
              <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-5 flex flex-col gap-5 shadow-xl">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Languages className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{t.targetLangLabel}</span>
                    </label>
                    <select
                      value={targetLanguage}
                      onChange={(e) => setTargetLanguage(e.target.value)}
                      className="w-full bg-[#090c14] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-cyan-500"
                    >
                      {TARGET_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-indigo-400" />
                      <span>{t.toneLabel}</span>
                    </label>
                    <select
                      value={translationTone}
                      onChange={(e) => setTranslationTone(e.target.value as any)}
                      className="w-full bg-[#090c14] border border-white/15 rounded-xl px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-cyan-500"
                    >
                      <option value="auto">{t.toneAuto}</option>
                      <option value="formal">{t.toneFormal}</option>
                      <option value="colloquial">{t.toneColloquial}</option>
                    </select>
                  </div>

                  <div className="bg-[#090c14] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-slate-200">{t.shorteningLabel}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">{t.shorteningDesc}</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enableShortening}
                      onChange={(e) => setEnableShortening(e.target.checked)}
                      className="w-4 h-4 accent-cyan-500 cursor-pointer shrink-0"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleTranslateAllSubtitles}
                    disabled={isTranslating || segments.length === 0}
                    className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/20 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                  >
                    {isTranslating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{isTranslating ? t.translatingBtn : t.translateAllBtn}</span>
                  </button>

                  {overviewStats.translatedCount > 0 && (
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-xl">
                      ✓ {overviewStats.translatedCount} / {overviewStats.count} {t.translatedBadge}
                    </span>
                  )}
                </div>

                {translationError && (
                  <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 text-xs">
                    {translationError}
                  </div>
                )}

                {(isTranslating || translationLogs.length > 0) && (
                  <div className="space-y-3">
                    {isTranslating && (
                      <div className="space-y-1">
                        <div className="w-full bg-[#090c14] h-2 rounded-full overflow-hidden border border-white/10">
                          <div
                            className="bg-gradient-to-r from-cyan-500 to-indigo-500 h-full transition-all duration-300"
                            style={{ width: `${translationProgress}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">{translationMessage}</p>
                      </div>
                    )}
                    <LiveLogViewer
                      logs={translationLogs}
                      stageName={isFa ? "ترجمه" : "Translation"}
                      isProcessing={isTranslating}
                      defaultExpanded={isTranslating}
                      uiLang={uiLang}
                    />
                  </div>
                )}
              </div>

              {/* Optional Collapsible Dialogue Editor */}
              <div className="bg-[#0d111c] border border-white/10 rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDialogues(!showDialogues)}
                  className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <span className="text-xs font-bold text-slate-200 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-cyan-400" />
                    <span>{showDialogues ? t.hideDialoguesBtn : t.showDialoguesBtn}</span>
                  </span>
                  {showDialogues ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {showDialogues && (
                  <div className="p-5 border-t border-white/10 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="relative flex-1 min-w-[200px] max-w-xs">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute top-3 start-3" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder={t.searchDialogues}
                          className="w-full bg-[#090c14] border border-white/15 rounded-xl ps-9 pe-3 py-2 text-xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const lastEnd = segments.length > 0 ? segments[segments.length - 1].endTime : "00:00:00,000";
                          setSegments([
                            ...segments,
                            { id: segments.length + 1, startTime: lastEnd, endTime: lastEnd, text: "", translatedText: "" },
                          ]);
                        }}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t.addSegmentBtn}</span>
                      </button>
                    </div>

                    <div className="max-h-[420px] overflow-y-auto space-y-3 pe-1">
                      {filteredSegments.map((seg) => {
                        const realIdx = segments.findIndex((s) => s.id === seg.id);
                        const wpm = calculateWpm(seg.text, seg.startTime, seg.endTime);
                        const spd = getSpeedStatus(wpm, isFa);
                        return (
                          <div key={seg.id} className="bg-[#090c14] border border-white/10 rounded-xl p-3.5 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                                <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 font-bold shrink-0">#{seg.id}</span>
                                <div className="flex items-center gap-1.5" dir="ltr">
                                  <input
                                    value={seg.startTime}
                                    onChange={(e) => {
                                      const copy = [...segments];
                                      copy[realIdx].startTime = e.target.value;
                                      setSegments(copy);
                                    }}
                                    className="w-28 bg-[#111624] border border-white/10 rounded px-2 py-0.5 text-center"
                                  />
                                  <span className="text-slate-500">→</span>
                                  <input
                                    value={seg.endTime}
                                    onChange={(e) => {
                                      const copy = [...segments];
                                      copy[realIdx].endTime = e.target.value;
                                      setSegments(copy);
                                    }}
                                    className="w-28 bg-[#111624] border border-white/10 rounded px-2 py-0.5 text-center"
                                  />
                                </div>
                                {spd && (
                                  <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-sans whitespace-nowrap shrink-0 ${spd.color}`}>
                                    {wpm} {t.wpmUnit} • {spd.label}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  title={t.retranslateOne}
                                  onClick={() => handleTranslateSegment(realIdx)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-cyan-600 text-slate-300 hover:text-white cursor-pointer"
                                >
                                  <Languages className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setSegments(segments.filter((_, i) => i !== realIdx).map((s, idx) => ({ ...s, id: idx + 1 })))
                                  }
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-600 text-slate-300 hover:text-white cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              <div>
                                <label className="text-[10px] text-slate-500 block mb-1">{t.originalTextLabel}</label>
                                <textarea
                                  rows={2}
                                  value={seg.text}
                                  onChange={(e) => {
                                    const copy = [...segments];
                                    copy[realIdx].text = e.target.value;
                                    setSegments(copy);
                                  }}
                                  className="w-full bg-[#101522] border border-white/10 rounded-lg p-2 text-xs text-slate-200 resize-none"
                                />
                              </div>
                              <div>
                                <label className="text-[10px] text-cyan-400 block mb-1">{t.translatedTextLabel}</label>
                                <textarea
                                  rows={2}
                                  value={seg.translatedText || ""}
                                  onChange={(e) => {
                                    const copy = [...segments];
                                    copy[realIdx].translatedText = e.target.value;
                                    setSegments(copy);
                                  }}
                                  className="w-full bg-[#101522] border border-cyan-500/25 rounded-lg p-2 text-xs text-white resize-none"
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Navigation Footer */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {t.prevStep}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-3 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-cyan-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <span>{t.nextToVoice}</span>
                  {isFa ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>
              </div>
            </motion.div>
          )}

          {/* ================= STEP 4: CATEGORIZED VOICE & MIX SETTINGS ================= */}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex flex-col gap-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-white">{t.voiceSectionTitle}</h2>
                  <p className="text-xs text-slate-400 mt-1">{t.voiceSectionDesc}</p>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-xs flex items-center gap-2">
                  <Mic className="w-4 h-4 text-cyan-400" />
                  <span className="text-slate-300">{t.selectedVoiceLabel}</span>
                  <span className="font-extrabold text-cyan-300">{selectedVoiceObj.name}</span>
                </div>
              </div>

              {/* 10 Voice Category Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {VOICE_CATEGORIES.map((cat) => {
                  const active = selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedCategory(cat.id)}
                      className={`p-3 rounded-xl border text-start transition-all cursor-pointer ${
                        active
                          ? "bg-gradient-to-br from-cyan-500/20 to-indigo-600/20 border-cyan-400/60 shadow-lg shadow-cyan-500/10"
                          : "bg-[#0d111c] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`text-xs font-extrabold ${active ? "text-cyan-300" : "text-slate-200"}`}>
                          {isFa ? cat.nameFa : cat.nameEn}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-slate-400">
                          {cat.count}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">
                        {isFa ? cat.descFa : cat.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Filtered Voices Grid (Only the chosen category!) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredVoices.map((voice) => {
                  const isSel = selectedVoice === voice.id;
                  return (
                    <button
                      key={voice.id}
                      type="button"
                      onClick={() => setSelectedVoice(voice.id)}
                      className={`p-4 rounded-2xl border text-start transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        isSel
                          ? "bg-cyan-500/15 border-cyan-400 shadow-lg shadow-cyan-500/15"
                          : "bg-[#0d111c] border-white/10 hover:border-white/25"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-extrabold ${isSel ? "text-cyan-300" : "text-white"}`}>
                            {voice.name}
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300">
                            {isFa ? voice.pitchFa : voice.pitchEn}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          {isFa ? voice.descriptionFa : voice.descriptionEn}
                        </p>
                      </div>
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border ${
                          isSel
                            ? "bg-cyan-500 text-slate-950 border-cyan-400"
                            : "bg-white/5 text-slate-400 border-white/10"
                        }`}
                      >
                        {isSel ? <Check className="w-4 h-4" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Delivery Mode & Advanced Settings */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-[#0d111c] border border-white/10 rounded-2xl p-5 space-y-3">
                  <h4 className="text-xs font-extrabold text-slate-300 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-cyan-400" />
                    <span>{t.deliveryModeTitle}</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-2 bg-[#090c14] p-1 rounded-xl border border-white/10">
                    <button
                      type="button"
                      onClick={() => setPodcastMode(false)}
                      className={`py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        !podcastMode ? "bg-cyan-500 text-slate-950" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t.modeSynced}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPodcastMode(true)}
                      className={`py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        podcastMode ? "bg-cyan-500 text-slate-950" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t.modePodcast}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    {!podcastMode ? t.modeSyncedDesc : t.modePodcastDesc}
                  </p>
                </div>

                <div className="bg-[#0d111c] border border-white/10 rounded-2xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdvanced(!showAdvanced)}
                    className="w-full px-5 py-4 flex items-center justify-between hover:bg-white/5 cursor-pointer"
                  >
                    <span className="text-xs font-extrabold text-slate-200 flex items-center gap-2">
                      <Settings className="w-4 h-4 text-indigo-400" />
                      <span>{t.advancedSettings}</span>
                    </span>
                    {showAdvanced ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                  </button>

                  {showAdvanced && (
                    <div className="p-5 pt-2 border-t border-white/10 space-y-4 text-xs">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-200">{t.keepOriginalLabel}</span>
                          <input
                            type="checkbox"
                            checked={keepOriginal}
                            onChange={(e) => setKeepOriginal(e.target.checked)}
                            className="w-4 h-4 accent-cyan-500 cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">{t.keepOriginalDesc}</p>
                        {keepOriginal && (
                          <div className="flex items-center gap-3 bg-[#090c14] p-2.5 rounded-xl border border-white/10">
                            <span className="text-[11px] text-slate-400">{t.originalVolLabel}</span>
                            <input
                              type="range"
                              min="0"
                              max="1"
                              step="0.05"
                              value={originalVolume}
                              onChange={(e) => setOriginalVolume(parseFloat(e.target.value))}
                              className="flex-1 accent-cyan-500"
                            />
                            <span className="font-mono text-cyan-400 font-bold">{Math.round(originalVolume * 100)}%</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-200">{t.stretchLabel}</span>
                          <input
                            type="checkbox"
                            checked={allowStretch}
                            onChange={(e) => setAllowStretch(e.target.checked)}
                            className="w-4 h-4 accent-cyan-500 cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">{t.stretchDesc}</p>
                        {allowStretch && (
                          <div className="flex items-center gap-3 bg-[#090c14] p-2.5 rounded-xl border border-white/10">
                            <span className="text-[11px] text-slate-400">{t.maxStretchLabel}</span>
                            <input
                              type="range"
                              min="1"
                              max="15"
                              step="1"
                              value={maxStretch}
                              onChange={(e) => setMaxStretch(parseInt(e.target.value, 10))}
                              className="flex-1 accent-cyan-500"
                            />
                            <span className="font-mono text-cyan-400 font-bold">{maxStretch}%</span>
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-slate-200">{t.balanceSpeedLabel}</span>
                          <input
                            type="checkbox"
                            checked={balanceSpeed}
                            onChange={(e) => setBalanceSpeed(e.target.checked)}
                            className="w-4 h-4 accent-cyan-500 cursor-pointer"
                          />
                        </div>
                        <p className="text-[11px] text-slate-400">{t.balanceSpeedDesc}</p>
                        {balanceSpeed && (
                          <div className="flex items-center gap-3 bg-[#090c14] p-2.5 rounded-xl border border-white/10">
                            <span className="text-[11px] text-slate-400">{t.maxSpeedLabel}</span>
                            <input
                              type="range"
                              min="1.4"
                              max="2.0"
                              step="0.05"
                              value={maxSpeedFactor}
                              onChange={(e) => setMaxSpeedFactor(parseFloat(e.target.value))}
                              className="flex-1 accent-cyan-500"
                            />
                            <span className="font-mono text-cyan-400 font-bold">{maxSpeedFactor}x</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {renderError && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/25 text-red-300 text-xs">
                  {renderError}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="px-4 py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {t.prevStep}
                </button>
                <button
                  type="button"
                  onClick={handleStartDubbing}
                  disabled={!fileId || segments.length === 0}
                  className="px-7 py-3.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-sm font-extrabold rounded-xl shadow-xl shadow-cyan-500/20 flex items-center gap-2 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t.startRenderBtn}</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* ================= STEP 5: RENDER & EXPORT ================= */}
          {step === 5 && (
            <motion.div
              key="step5"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="max-w-3xl w-full mx-auto bg-[#0d111c] border border-white/10 rounded-2xl p-6 sm:p-8 flex flex-col gap-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-white">{t.renderTitle}</h2>
                {activeJob && (
                  <span className="text-[11px] font-mono text-slate-400">#{activeJob.id}</span>
                )}
              </div>

              {activeJob && (
                <>
                  <div className="flex items-center gap-3 bg-[#090c14] border border-white/10 rounded-xl p-4">
                    {activeJob.status === "completed" ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                    ) : activeJob.status === "failed" ? (
                      <AlertCircle className="w-6 h-6 text-red-400 shrink-0" />
                    ) : (
                      <Loader2 className="w-6 h-6 text-cyan-400 animate-spin shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white">
                        {activeJob.status === "completed"
                          ? t.renderCompleted
                          : activeJob.status === "failed"
                          ? t.renderFailed
                          : t.renderProcessing}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{activeJob.message}</p>
                      {activeJob.status === "failed" && activeJob.error && (
                        <p className="text-xs text-red-400 font-mono mt-2">{activeJob.error}</p>
                      )}
                    </div>
                    <span className="text-xs font-mono font-bold text-cyan-400">{activeJob.progress}%</span>
                  </div>

                  <div className="w-full bg-[#090c14] h-2 rounded-full overflow-hidden border border-white/10">
                    <div
                      className="bg-gradient-to-r from-cyan-500 to-indigo-600 h-full transition-all duration-300"
                      style={{ width: `${activeJob.progress}%` }}
                    />
                  </div>

                  <LiveLogViewer
                    logs={activeJob.logs || []}
                    stageName={isFa ? "دوبله و میکس" : "Dubbing"}
                    isProcessing={activeJob.status === "pending" || activeJob.status === "processing"}
                    defaultExpanded={activeJob.status !== "completed"}
                    uiLang={uiLang}
                  />

                  {activeJob.status === "completed" && activeJob.resultUrl && (() => {
                    const mainEndpoint = toDownloadEndpoint(activeJob.resultUrl);
                    const audioEndpoint = activeJob.audioResultUrl ? toDownloadEndpoint(activeJob.audioResultUrl) : null;
                    return (
                      <div className="space-y-4 pt-2 border-t border-white/10">
                        {isBlobLoading && (
                          <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                            <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                            <span>{t.loadingMedia}</span>
                          </div>
                        )}

                        {!isBlobLoading && (
                          <div className="rounded-xl overflow-hidden bg-black border border-white/10 p-3">
                            {fileType === "video" ? (
                              <video src={mediaBlobUrl || mainEndpoint} controls className="w-full max-h-80 rounded-lg" />
                            ) : (
                              <audio src={mediaBlobUrl || mainEndpoint} controls className="w-full" />
                            )}
                          </div>
                        )}

                        {blobLoadError && (
                          <p className="text-[11px] text-amber-400">{blobLoadError}</p>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <a
                            href={mediaBlobUrl || `${mainEndpoint}${mainEndpoint.includes("?") ? "&" : "?"}download=true`}
                            download={fileName ? `dubbed_${fileName}` : "dubbed_media.mp4"}
                            className="py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2"
                          >
                            <Download className="w-4 h-4" />
                            <span>{t.downloadVideo}</span>
                          </a>

                          {audioEndpoint && (
                            <a
                              href={audioBlobUrl || `${audioEndpoint}${audioEndpoint.includes("?") ? "&" : "?"}download=true`}
                              download={fileName ? `dubbed_${fileName.replace(/\.[^/.]+$/, "")}.mp3` : "dubbed_audio.mp3"}
                              className="py-3 px-4 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-2"
                            >
                              <Download className="w-4 h-4" />
                              <span>{t.downloadAudio}</span>
                            </a>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleSaveToColabDrive(getFileNameFromUrl(activeJob.resultUrl || ""), "main")}
                            disabled={isSavingToDrive["main"]}
                            className="py-2.5 px-4 bg-[#121726] hover:bg-slate-800 border border-white/10 text-cyan-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                          >
                            {isSavingToDrive["main"] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <HardDrive className="w-3.5 h-3.5" />}
                            <span>{t.saveToColab}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSaveToDrive(getFileNameFromUrl(activeJob.resultUrl || ""), "oauth_main")}
                            disabled={isSavingToDrive["oauth_main"]}
                            className="py-2.5 px-4 bg-[#121726] hover:bg-slate-800 border border-white/10 text-indigo-300 font-bold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer"
                          >
                            {isSavingToDrive["oauth_main"] ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Cloud className="w-3.5 h-3.5" />}
                            <span>{t.saveToOauthDrive}</span>
                          </button>
                        </div>

                        {(saveToDriveResult["main"] || saveToDriveResult["oauth_main"]) && (
                          <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
                            {saveToDriveResult["main"] || saveToDriveResult["oauth_main"]}
                          </p>
                        )}
                      </div>
                    );
                  })()}
                </>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-4 py-2.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl cursor-pointer"
                >
                  {t.rerenderBtn}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Subtle Footer */}
      <footer className="relative z-10 border-t border-white/5 py-4 px-6 text-center">
        <a
          href="https://youtube.com/@aigolden"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-red-400 transition-colors"
        >
          <Youtube className="w-4 h-4 text-red-500" />
          <span>{t.footerChannel}</span>
        </a>
      </footer>

      {/* API Key Modal */}
      {isApiKeyModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0d111c] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white flex items-center gap-2">
                <Key className="w-4 h-4 text-amber-400" />
                <span>{t.apiModalTitle}</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsApiKeyModalOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">{t.apiModalDesc}</p>
            <input
              type="password"
              dir="ltr"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={t.apiModalPlaceholder}
              className="w-full bg-[#090c14] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs font-mono"
            />
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-cyan-400 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t.getFreeKey}</span>
            </a>
            <div className="flex items-center justify-end gap-2 pt-2">
              {customApiKey && (
                <button
                  type="button"
                  onClick={handleRemoveApiKey}
                  className="px-3.5 py-2 text-xs font-bold text-red-400 hover:bg-red-500/10 rounded-xl cursor-pointer"
                >
                  {t.removeKey}
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsApiKeyModalOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-300 bg-slate-800 rounded-xl cursor-pointer"
              >
                {t.close}
              </button>
              <button
                type="button"
                onClick={handleSaveApiKey}
                className="px-4 py-2 text-xs font-bold text-slate-950 bg-cyan-500 hover:bg-cyan-400 rounded-xl cursor-pointer"
              >
                {t.saveKey}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Live Logs Modal */}
      {showLiveLogsModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0d111c] border border-white/15 rounded-2xl max-w-3xl w-full p-5 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">{t.liveConsole}</h3>
              <button
                type="button"
                onClick={() => setShowLiveLogsModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <LiveLogViewer
              logs={activeAllLogs}
              isProcessing={isUploading || isTranslating || (activeJob ? ["pending", "processing"].includes(activeJob.status) : false)}
              defaultExpanded={true}
              uiLang={uiLang}
            />
          </div>
        </div>
      )}
    </div>
  );
}
