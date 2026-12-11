"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  Disc,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Calendar,
  AlertCircle,
  Users,
  Search,
  Music,
  Image as ImageIcon,
  Upload,
  Loader2,
  Check,
} from "lucide-react";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { uploadFile } from "@/lib/supabase";
import {
  createEmptyTrack,
  formatDuration,
  MAX_ARTWORK_FILE_SIZE_BYTES,
  ReleaseTrackForm,
  validateTrackFormList,
} from "@/lib/release-form";
import TrackCreditsAudioSection from "@/components/releases/TrackCreditsAudioSection";

interface RosterArtist {
  id: string;
  stageName: string;
  username?: string | null;
}

const steps = [
  { id: 1, name: "Artist", icon: <Users className="w-5 h-5" /> },
  { id: 2, name: "Metadata & Rights", icon: <Disc className="w-5 h-5" /> },
  { id: 3, name: "Artists, Credits & Audio", icon: <Music className="w-5 h-5" /> },
  { id: 4, name: "Artwork", icon: <ImageIcon className="w-5 h-5" /> },
  { id: 5, name: "Review", icon: <CheckCircle2 className="w-5 h-5" /> },
];

export default function LabelNewReleasePage() {
  const [currentStep, setCurrentStep] = useState(1);
  const [roster, setRoster] = useState<RosterArtist[]>([]);
  const [isLoadingRoster, setIsLoadingRoster] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [formData, setFormData] = useState({
    artistId: "",
    title: "",
    type: "Single",
    albumTitle: "",
    genre: "",
    subGenre: "",
    language: "",
    releaseDate: "",
    copyrightHolder: "",
    pLine: "",
    copyrightYear: new Date().getFullYear(),
    isExplicit: false,
    artworkUrl: "",
  });

  const [tracks, setTracks] = useState<ReleaseTrackForm[]>([createEmptyTrack(1)]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [error, setError] = useState("");
  const router = useRouter();

  const isMultiTrackType = formData.type === "Album" || formData.type === "EP";

  useEffect(() => {
    const fetchRoster = async () => {
      try {
        const res = await fetch("/api/label/roster");
        const data = await res.json();
        if (data.artists) setRoster(data.artists);
      } catch {
        console.error("Failed to fetch roster");
      } finally {
        setIsLoadingRoster(false);
      }
    };

    fetchRoster();
  }, []);

  const updateFormData = (field: string, value: string | number | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleReleaseTypeChange = (nextType: string) => {
    setFormData((prev) => ({
      ...prev,
      type: nextType,
      albumTitle: nextType === "Album" ? prev.albumTitle : "",
    }));

    if (nextType === "Single") {
      setTracks((prev) => [
        {
          ...(prev[0] || createEmptyTrack(1)),
          trackNumber: 1,
          title: formData.title,
        },
      ]);
    }
  };

  const nextStep = () => {
    if (currentStep === 1 && !formData.artistId) {
      setError("Please select an artist first.");
      return;
    }

    if (currentStep === 2) {
      if (!formData.title.trim() || !formData.genre || !formData.language.trim() || !formData.releaseDate) {
        setError("Please fill in all required release metadata fields.");
        return;
      }
      if (formData.type === "Album" && !formData.albumTitle.trim()) {
        setError("Please enter the Album Title.");
        return;
      }
      if (!formData.copyrightHolder.trim()) {
        setError("Please enter the © Line Name (copyright holder).");
        return;
      }
      if (!formData.pLine.trim()) {
        setError("Please enter the ℗ Line Name (phonographic owner).");
        return;
      }
      if (formData.type === "Single") {
        setTracks((prev) => [
          {
            ...(prev[0] || createEmptyTrack(1)),
            trackNumber: 1,
            title: formData.title.trim(),
          },
        ]);
      }
    }

    if (currentStep === 3) {
      const trackError = validateTrackFormList(tracks, isMultiTrackType, formData.title);
      if (trackError) {
        setError(trackError);
        return;
      }
    }

    setError("");
    setCurrentStep((prev) => Math.min(prev + 1, steps.length));
  };

  const prevStep = () => {
    setError("");
    setCurrentStep((prev) => Math.max(prev - 1, 1));
  };

  const handleArtworkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_ARTWORK_FILE_SIZE_BYTES) {
      setError("Cover art exceeds the 50MB maximum limit.");
      return;
    }

    setUploadingField("artwork");
    setError("");

    try {
      const url = await uploadFile(file, "releases", "artwork");
      updateFormData("artworkUrl", url);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Upload failed";
      setError(`Artwork upload failed: ${message}`);
    } finally {
      setUploadingField(null);
      e.target.value = "";
    }
  };

  const handleSubmit = async () => {
    setError("");
    setIsSubmitting(true);

    try {
      const payload = {
        ...formData,
        title: formData.title.trim(),
        albumTitle: formData.type === "Album" ? formData.albumTitle.trim() : null,
        copyrightHolder: formData.copyrightHolder.trim(),
        pLine: formData.pLine.trim(),
        tracks: tracks.map((track, index) => ({
          trackNumber: index + 1,
          title: isMultiTrackType ? track.title.trim() : formData.title.trim(),
          featuredArtists: track.featuredArtists.trim(),
          lyricist: track.lyricist.trim(),
          composer: track.composer.trim(),
          producer: track.producer.trim(),
          mixer: track.mixer.trim(),
          master: track.master.trim(),
          audioFileUrl: track.audioFileUrl,
          duration: track.duration,
        })),
      };

      const response = await fetch("/api/releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        router.push("/dashboard/label/catalog?success=true");
      } else {
        const data = await response.json();
        setError(data.error || "Failed to submit release.");
      }
    } catch {
      setError("Error connecting to server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredRoster = roster.filter(
    (artist) =>
      artist.stageName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (artist.username && artist.username.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const selectedArtist = roster.find((a) => a.id === formData.artistId);

  return (
    <div className="max-w-5xl mx-auto space-y-12 pb-20">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/dashboard/label/catalog"
            className="flex items-center gap-2 text-white/40 hover:text-primary transition-colors text-xs font-bold mb-2 uppercase tracking-widest"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Catalog
          </Link>
          <h1 className="text-4xl font-black font-display text-white tracking-tighter italic">
            Create <span className="gradient-text">Release</span>
          </h1>
        </div>

        {/* Step Progress */}
        <div className="hidden md:flex items-center gap-3">
          {steps.map((step, i) => (
            <div key={step.id} className="flex items-center">
              <div
                title={step.name}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                  currentStep >= step.id
                    ? "bg-primary text-black"
                    : "bg-white/5 text-white/40 border border-white/5"
                }`}
              >
                {currentStep > step.id ? <CheckCircle2 className="w-5 h-5" /> : step.icon}
              </div>
              {i < steps.length - 1 && (
                <div
                  className={`w-8 h-px mx-1 ${currentStep > step.id ? "bg-primary" : "bg-white/10"}`}
                ></div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="glass p-8 md:p-12 rounded-[2.5rem] border border-white/5 shadow-3xl min-h-[600px] flex flex-col relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[100px] -z-10"></div>
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-secondary/5 blur-[100px] -z-10"></div>

        {error && (
          <div className="mb-8 p-4 bg-red-500/10 border border-red-500/20 rounded-2xl flex gap-3 text-red-400 text-sm font-bold animate-in fade-in slide-in-from-top-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            {error}
          </div>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={currentStep}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="flex-grow"
          >
            {/* Step 1: Artist Selection */}
            {currentStep === 1 && (
              <div className="space-y-8">
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-white italic">Select Roster Artist</h2>
                  <p className="text-white/40 text-sm font-sans">
                    Choose the roster artist account owning this distribution.
                  </p>
                </div>

                <div className="relative group">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20 group-focus-within:text-primary transition-colors" />
                  <input
                    type="text"
                    placeholder="Search your roster..."
                    className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 pl-12 pr-6 text-white outline-none focus:border-primary/50 transition-all"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                  {isLoadingRoster ? (
                    [1, 2, 3].map((i) => <div key={i} className="h-24 bg-white/5 rounded-2xl animate-pulse" />)
                  ) : filteredRoster.length > 0 ? (
                    filteredRoster.map((artist) => (
                      <button
                        key={artist.id}
                        type="button"
                        onClick={() => updateFormData("artistId", artist.id)}
                        className={`p-6 rounded-2xl border text-left transition-all flex flex-col gap-2 relative group ${
                          formData.artistId === artist.id
                            ? "bg-primary/10 border-primary shadow-lg shadow-primary/5"
                            : "bg-white/5 border-white/5 hover:border-white/20"
                        }`}
                      >
                        <span
                          className={`font-bold text-lg ${
                            formData.artistId === artist.id ? "text-primary" : "text-white"
                          }`}
                        >
                          {artist.stageName}
                        </span>
                        <span className="text-[10px] font-mono text-white/30 uppercase tracking-widest">
                          @{artist.username || "artist"}
                        </span>
                        {formData.artistId === artist.id && (
                          <div className="absolute top-4 right-4 w-6 h-6 rounded-full bg-primary flex items-center justify-center">
                            <Check className="w-4 h-4 text-black" />
                          </div>
                        )}
                      </button>
                    ))
                  ) : (
                    <div className="col-span-full py-12 text-center space-y-4">
                      <Users className="w-12 h-12 text-white/10 mx-auto" />
                      <p className="text-white/40 text-sm italic">No artists found in your roster.</p>
                      <Link href="/dashboard/label/roster" className="text-xs font-bold text-primary hover:underline">
                        Manage Roster
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 2: Metadata & Copyright Rights */}
            {currentStep === 2 && (
              <div className="space-y-8">
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-white italic">Release Metadata & Rights</h2>
                  <p className="text-white/40 text-sm font-sans underline decoration-primary/30 underline-offset-4">
                    Enter release metadata, © copyright line, and ℗ phonographic line details.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      Release Title *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Midnight Waves"
                      className="w-full bg-black/40 border border-white/10 rounded-2xl py-5 px-6 text-white text-lg focus:border-primary/50 outline-none placeholder:text-white/10"
                      value={formData.title}
                      onChange={(e) => updateFormData("title", e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      Release Type *
                    </label>
                    <div className="grid grid-cols-3 gap-3">
                      {["Single", "EP", "Album"].map((type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleReleaseTypeChange(type)}
                          className={`py-4 rounded-xl border font-bold text-xs transition-all ${
                            formData.type === type
                              ? "bg-primary text-black border-primary"
                              : "bg-white/5 border-white/5 text-white/40 hover:border-white/20"
                          }`}
                        >
                          {type}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      Primary Genre *
                    </label>
                    <select
                      className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 px-6 text-white text-sm focus:border-primary/50 outline-none appearance-none"
                      value={formData.genre}
                      onChange={(e) => updateFormData("genre", e.target.value)}
                    >
                      <option value="">Select Genre</option>
                      <option value="Pop">Pop</option>
                      <option value="Hip Hop">Hip Hop</option>
                      <option value="Lo-Fi">Lo-Fi</option>
                      <option value="Electronic">Electronic</option>
                      <option value="Regional">Regional / Folk</option>
                    </select>
                  </div>

                  {formData.type === "Album" && (
                    <div className="md:col-span-2 space-y-2 animate-in fade-in slide-in-from-top-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-primary">
                        Album Title *
                      </label>
                      <input
                        type="text"
                        placeholder="Enter full Album Title"
                        className="w-full bg-black/40 border border-primary/40 rounded-2xl py-4 px-6 text-white text-base focus:border-primary outline-none placeholder:text-white/20"
                        value={formData.albumTitle}
                        onChange={(e) => updateFormData("albumTitle", e.target.value)}
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      Primary Language *
                    </label>
                    <input
                      type="text"
                      placeholder="Hindi, English, Punjabi, etc."
                      className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 px-6 text-white text-sm focus:border-primary/50 outline-none placeholder:text-white/10"
                      value={formData.language}
                      onChange={(e) => updateFormData("language", e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      Planned Release Date *
                    </label>
                    <div className="relative">
                      <Calendar className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
                      <input
                        type="date"
                        className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white text-sm focus:border-primary/50 outline-none"
                        value={formData.releaseDate}
                        onChange={(e) => updateFormData("releaseDate", e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      © Line Name (Composition / Artwork Copyright) *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Fastit Music India / Label Name"
                      className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 px-6 text-white text-sm focus:border-primary/50 outline-none placeholder:text-white/10"
                      value={formData.copyrightHolder}
                      onChange={(e) => updateFormData("copyrightHolder", e.target.value)}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                      ℗ Line Name (Sound Recording Rights) *
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Fastit Music India Pvt. Ltd."
                      className="w-full bg-black/40 border border-white/10 rounded-2xl py-4 px-6 text-white text-sm focus:border-primary/50 outline-none placeholder:text-white/10"
                      value={formData.pLine}
                      onChange={(e) => updateFormData("pLine", e.target.value)}
                    />
                  </div>

                  <div className="md:col-span-2 flex items-center gap-3 pt-2">
                    <input
                      id="label-explicit-toggle"
                      type="checkbox"
                      checked={formData.isExplicit}
                      onChange={(e) => updateFormData("isExplicit", e.target.checked)}
                      className="w-4 h-4 rounded accent-primary cursor-pointer"
                    />
                    <label htmlFor="label-explicit-toggle" className="text-xs font-bold text-white/60 cursor-pointer">
                      Contains Explicit Lyrics / Mature Content
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Artists, Credits & .wav Audio */}
            {currentStep === 3 && (
              <TrackCreditsAudioSection
                tracks={tracks}
                releaseTitle={formData.title}
                isMultiTrack={isMultiTrackType}
                uploadingField={uploadingField}
                onTracksChange={setTracks}
                onUploadingChange={setUploadingField}
                onError={setError}
                variant="wizard"
                idPrefix="label-create"
              />
            )}

            {/* Step 4: Artwork */}
            {currentStep === 4 && (
              <div className="space-y-8">
                <div className="space-y-2">
                  <h2 className="text-2xl font-black text-white italic">Release Artwork</h2>
                  <p className="text-white/40 text-sm font-sans underline decoration-primary/30 underline-offset-4">
                    Upload high-resolution cover art for your release.
                  </p>
                </div>

                <div className="flex flex-col items-center justify-center py-6 space-y-4">
                  <label className="text-[10px] font-black uppercase tracking-widest text-white/30">
                    Cover Art (Optional — PNG/JPG, Max 50MB)
                  </label>
                  <div className="w-72 h-72 relative group">
                    <input
                      type="file"
                      id="label-artwork-upload"
                      className="hidden"
                      accept="image/*"
                      onChange={handleArtworkUpload}
                      disabled={!!uploadingField}
                    />
                    <label
                      htmlFor="label-artwork-upload"
                      className={`w-full h-full rounded-3xl border-2 border-dashed flex flex-col items-center justify-center text-center p-6 transition-all cursor-pointer overflow-hidden ${
                        formData.artworkUrl
                          ? "border-green-500/50"
                          : "border-white/10 hover:border-primary/40"
                      }`}
                    >
                      {formData.artworkUrl && (
                        <img
                          src={formData.artworkUrl}
                          alt="Artwork Preview"
                          className="absolute inset-0 w-full h-full object-cover opacity-40 group-hover:scale-105 transition-transform pointer-events-none"
                        />
                      )}
                      <div className="z-10 bg-black/60 backdrop-blur-md p-5 rounded-2xl border border-white/10 space-y-2 group-hover:scale-105 transition-transform">
                        {uploadingField === "artwork" ? (
                          <Loader2 className="w-6 h-6 text-primary mx-auto animate-spin" />
                        ) : formData.artworkUrl ? (
                          <Check className="w-6 h-6 text-green-500 mx-auto" />
                        ) : (
                          <Upload className="w-6 h-6 text-primary mx-auto" />
                        )}
                        <div>
                          <p
                            className={`text-[10px] font-black uppercase tracking-widest ${
                              formData.artworkUrl ? "text-green-500" : "text-white"
                            }`}
                          >
                            {uploadingField === "artwork"
                              ? "Uploading..."
                              : formData.artworkUrl
                              ? "Artwork Ready"
                              : "Select Artwork"}
                          </p>
                        </div>
                      </div>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Review */}
            {currentStep === 5 && (
              <div className="space-y-10">
                <div className="text-center space-y-2">
                  <h2 className="text-3xl font-black text-white italic">Final Quality Check</h2>
                  <p className="text-white/40 text-sm font-sans tracking-tight">
                    Verify artist, metadata, © / ℗ rights lines, credits, and .wav audio masters before submitting.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="glass p-8 rounded-3xl border border-white/5 space-y-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black uppercase tracking-widest text-primary italic">
                        Distribution Identity
                      </p>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(2)}
                        className="text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                          Roster Artist
                        </p>
                        <p className="text-base font-bold text-white">
                          {selectedArtist?.stageName || "Unknown Artist"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                          Release Title
                        </p>
                        <p className="text-lg font-bold text-white">
                          {formData.title || "Untitled"} ({formData.type})
                        </p>
                      </div>
                      {formData.type === "Album" && formData.albumTitle && (
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            Album Title
                          </p>
                          <p className="text-base font-bold text-primary">{formData.albumTitle}</p>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-4 text-xs text-white/70">
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            Genre
                          </p>
                          <p className="font-bold mt-1">{formData.genre}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            Language
                          </p>
                          <p className="font-bold mt-1">{formData.language}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            Release Date
                          </p>
                          <p className="font-bold mt-1">{formData.releaseDate}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            Explicit
                          </p>
                          <p className="font-bold mt-1">{formData.isExplicit ? "Yes" : "Clean"}</p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            © Line
                          </p>
                          <p className="font-bold mt-1">
                            © {formData.copyrightYear} {formData.copyrightHolder}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20">
                            ℗ Line
                          </p>
                          <p className="font-bold mt-1">
                            ℗ {formData.copyrightYear} {formData.pLine}
                          </p>
                        </div>
                      </div>
                      {formData.artworkUrl && (
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest text-white/20 mb-2">
                            Cover Art
                          </p>
                          <div className="w-24 h-24 rounded-xl border border-white/10 overflow-hidden">
                            <img
                              src={formData.artworkUrl}
                              alt="Cover Art"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="glass p-8 rounded-3xl border border-white/5 space-y-5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-black uppercase tracking-widest text-primary italic">
                        Tracks, Credits & Audio
                      </p>
                      <button
                        type="button"
                        onClick={() => setCurrentStep(3)}
                        className="text-[10px] font-black uppercase tracking-widest text-white/40 hover:text-white"
                      >
                        Edit
                      </button>
                    </div>
                    <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                      {tracks.map((track, idx) => (
                        <div
                          key={`label-review-track-${idx}`}
                          className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Music className="w-4 h-4 text-primary" />
                              <span className="font-bold text-white text-sm">
                                {idx + 1}. {isMultiTrackType ? track.title : formData.title}
                              </span>
                            </div>
                            <span className="text-[10px] font-bold text-white/40">
                              {formatDuration(track.duration)}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px] text-white/70">
                            <p>
                              <span className="text-white/30">Artists:</span> {track.featuredArtists}
                            </p>
                            <p>
                              <span className="text-white/30">Writer/Lyricist:</span> {track.lyricist}
                            </p>
                            <p>
                              <span className="text-white/30">Producer:</span> {track.producer}
                            </p>
                            {track.composer && (
                              <p>
                                <span className="text-white/30">Composer:</span> {track.composer}
                              </p>
                            )}
                            {track.mixer && (
                              <p>
                                <span className="text-white/30">Mixer:</span> {track.mixer}
                              </p>
                            )}
                            {track.master && (
                              <p>
                                <span className="text-white/30">Mastering:</span> {track.master}
                              </p>
                            )}
                          </div>
                          {track.audioFileUrl && (
                            <audio controls src={track.audioFileUrl} className="w-full h-9" />
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="btn-gradient w-full py-6 rounded-2xl font-black text-lg uppercase tracking-widest hover:scale-[1.01] active:scale-[0.99] transition-all shadow-[0_20px_40px_rgba(255,136,182,0.2)] flex items-center justify-center gap-3"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin" />
                      Processing Release...
                    </>
                  ) : (
                    "SUBMIT RELEASE FOR DISTRIBUTION"
                  )}
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Footer Actions */}
        {currentStep < 5 && (
          <div className="mt-12 pt-8 border-t border-white/5 flex justify-between items-center">
            <button
              type="button"
              onClick={prevStep}
              disabled={currentStep === 1}
              className="px-8 py-3 rounded-xl font-bold text-white/40 hover:text-white transition-all disabled:opacity-0"
            >
              Previous Step
            </button>
            <button
              type="button"
              onClick={nextStep}
              disabled={!!uploadingField}
              className="btn-gradient px-12 py-4 rounded-xl font-black text-sm uppercase tracking-widest flex items-center gap-3 group transition-all disabled:opacity-50"
            >
              Continue <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
