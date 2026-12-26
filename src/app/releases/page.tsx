"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Search, 
  Filter, 
  Trash2, 
  Loader2,
  PlusCircle,
  X,
  Check,
  Upload
} from "lucide-react";
import { RealIcon } from "@/components/shared/RealIcon";
import { useAudioStore } from "@/lib/store/useAudioStore";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { uploadFile } from "@/lib/supabase";
import { VinylCard } from "@/components/shared/VinylCard";
import { ScribbleUnderline, ScribbleUnderlineDouble, CurlyArrow, BadgeStamp } from "@/components/shared/Doodles";

export default function ReleasesPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [realReleases, setRealReleases] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const { setTrack } = useAudioStore();

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    artistName: "",
    youtubeUrl: "",
    coverArtUrl: "",
    genre: "Pop",
    releaseDate: new Date().toISOString().split('T')[0],
    slug: "",
    spotifyUrl: "",
    appleMusicUrl: "",
    ytMusicUrl: "",
    jioSaavnUrl: ""
  });
  const [isUploadingArtwork, setIsUploadingArtwork] = useState(false);

  const isAdminOrStaff = session?.user?.role === "ADMIN" || session?.user?.role === "EMPLOYEE";

  useEffect(() => {
    fetchReleases();
  }, []);

  const fetchReleases = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/releases/public");
      const data = await res.json();
      if (data.releases) {
        setRealReleases(data.releases);
      }
    } catch (err) {
      console.error("Error fetching releases:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRemoveRelease = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!confirm("Are you sure you want to remove this release from the public catalog?")) return;
    
    try {
      console.log(`Attempting to delete release: ${id}`);
      const res = await fetch(`/api/releases/manage/${id}`, {
        method: "DELETE",
      });
      
      if (res.ok) {
        setRealReleases(prev => prev.filter(r => r.id !== id));
      } else {
        const errorData = await res.json();
        alert(`Failed to remove release: ${errorData.error || "Unknown error"}\nDetails: ${errorData.details || "None"}`);
      }
    } catch (err) {
      console.error("Error removing release:", err);
      alert("An error occurred while removing the release.");
    }
  };

  const [editingRelease, setEditingRelease] = useState<any | null>(null);

  const handleEditClick = (e: React.MouseEvent, rel: any) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingRelease({
      id: rel.id,
      title: rel.title || "",
      artistName: rel.artist || "",
      youtubeUrl: rel.youtubeUrl || rel.audioUrl || "",
      coverArtUrl: rel.cover || rel.coverArtUrl || "",
      genre: rel.genre || "Pop",
      releaseDate: rel.releaseDate ? new Date(rel.releaseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
      slug: rel.slug || "",
      spotifyUrl: rel.spotifyUrl || "",
      appleMusicUrl: rel.appleMusicUrl || "",
      ytMusicUrl: rel.ytMusicUrl || "",
      jioSaavnUrl: rel.jioSaavnUrl || ""
    });
  };

  const handleEditReleaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/releases/manage", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingRelease)
      });
      if (res.ok) {
        setEditingRelease(null);
        fetchReleases();
      } else {
        alert("Failed to update release.");
      }
    } catch (err) {
      console.error("Error editing release:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditArtworkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingArtwork(true);
    try {
      const url = await uploadFile(file, "releases", "artwork");
      setEditingRelease(prev => ({ ...prev, coverArtUrl: url }));
    } catch (err: any) {
      console.error("Artwork upload failed:", err);
      alert(`Upload failed: ${err.message}`);
    } finally {
      setIsUploadingArtwork(false);
    }
  };

  const handleArtworkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingArtwork(true);
    try {
      const url = await uploadFile(file, "releases", "artwork");
      setFormData(prev => ({ ...prev, coverArtUrl: url }));
    } catch (err: any) {
      console.error("Artwork upload failed:", err);
      alert(`Upload failed: ${err.message}`);
    } finally {
      setIsUploadingArtwork(false);
    }
  };

  const handleAddRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch("/api/releases/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      if (res.ok) {
        const data = await res.json();
        const newRel = {
          id: data.release.id,
          title: data.release.title,
          artist: data.release.artistName,
          cover: data.release.coverArtUrl || "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=800&q=80",
          genre: data.release.genre,
          releaseDate: data.release.releaseDate,
          audioUrl: data.release.audioFileUrl,
          slug: data.release.slug || data.release.id
        };
        setRealReleases(prev => [newRel, ...prev]);
        setIsModalOpen(false);
        setFormData({ 
          title: "", 
          artistName: "", 
          youtubeUrl: "", 
          coverArtUrl: "", 
          genre: "Pop", 
          releaseDate: new Date().toISOString().split('T')[0], 
          slug: "", 
          spotifyUrl: "", 
          appleMusicUrl: "", 
          ytMusicUrl: "", 
          jioSaavnUrl: "" 
        });
      } else {
        alert("Failed to add release.");
      }
    } catch (err) {
      console.error("Error adding release:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePlay = (e: React.MouseEvent, rel: any) => {
    e.preventDefault();
    e.stopPropagation();
    router.push(`/releases/${rel.slug || rel.id}`);
  };

  const genres = ["All", "Pop", "Rock", "Hip Hop", "Electronic", "Folk", "Lo-Fi", "Classical", "Jazz", "Devotional"];

  const filteredReleases = realReleases.filter((rel: any) => {
    const matchesSearch = 
      rel.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      rel.artist.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGenre = selectedGenre === "All" || (rel.genre && rel.genre.includes(selectedGenre));
    return matchesSearch && matchesGenre;
  });

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <div className="min-h-screen pt-24 pb-20 px-8 relative overflow-visible">
      {/* Background Decor */}
      <div className="absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[100px] -z-10"></div>
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-secondary/5 rounded-full blur-[100px] -z-10"></div>

      <div className="max-w-7xl mx-auto relative">
        {/* Stamp Overlay */}
        <div className="absolute top-10 right-20 hidden lg:block z-20">
          <BadgeStamp text="Real Sounds" type="pink" />
        </div>

        {/* Header Section */}
        <div className="flex flex-col md:flex-row justify-between items-end gap-8 mb-20 relative">
          <div className="space-y-4">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="inline-block px-4 py-1.5 border-2 border-foreground dark:border-white text-primary font-bold text-xs tracking-widest uppercase bg-black shadow-[3px_3px_0px_0px_#f00a88]"
            >
              The Sound of Fastit
            </motion.div>
            <motion.h1 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-5xl md:text-7xl font-black font-display text-foreground tracking-tighter leading-none relative inline-block"
            >
              Our <span className="relative inline-block pr-1 text-secondary">Releases.<ScribbleUnderlineDouble color="#00b0fc" /></span>
              
              {/* Annotation sketch note */}
              <div className="absolute -top-12 left-[105%] hidden md:block">
                <CurlyArrow direction="left" className="w-14 h-14 text-secondary rotate-12" />
                <span className="absolute -top-4 left-10 font-handwriting text-secondary text-xl w-32 leading-none rotate-3">
                  Explore the library!
                </span>
              </div>
            </motion.h1>
            <p className="text-foreground/75 dark:text-white/70 text-lg max-w-xl font-sans font-semibold">
              Discover the latest independent music from across India, delivered globally through the Fastit network.
            </p>
          </div>

          <div className="flex flex-col items-end gap-4 w-full md:w-auto z-20 relative">
            {isAdminOrStaff && (
              <button 
                onClick={() => setIsModalOpen(true)}
                className="btn-neubrutalist px-6 py-3 rounded-none flex items-center gap-2 font-black text-xs tracking-widest uppercase hover:scale-105 transition-all shadow-md"
              >
                <PlusCircle className="w-4 h-4" /> Add Public Release
              </button>
            )}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col sm:flex-row gap-4 w-full"
            >
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-foreground/40 dark:text-white/40" />
                <input 
                  type="text" 
                  placeholder="Search tracks, artists..."
                  className="w-full sm:w-[280px] bg-[var(--card-bg)] border-2 border-[var(--foreground)] focus:border-secondary rounded-none py-3 pl-12 pr-4 text-[var(--foreground)] placeholder:text-[var(--foreground)]/40 shadow-[3px_3px_0px_0px_#f00a88] outline-none transition-all font-sans text-sm font-semibold"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 bg-[var(--card-bg)] border-2 border-[var(--foreground)] rounded-none px-4 py-2 shadow-[3px_3px_0px_0px_#00b0fc]">
                <Filter className="w-4 h-4 text-foreground/40 dark:text-white/40" />
                <select 
                  className="bg-transparent text-[var(--foreground)] text-xs font-bold outline-none cursor-pointer pr-4"
                  value={selectedGenre}
                  onChange={(e) => setSelectedGenre(e.target.value)}
                >
                  {genres.map(g => <option key={g} value={g} className="bg-[var(--card-bg)] text-[var(--foreground)]">{g}</option>)}
                </select>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Catalog Grid (with extra gap spacing on right to accommodate vinyl record slideout) */}
        {isLoading ? (
          <div className="py-40 flex flex-col items-center justify-center gap-4">
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
            <p className="text-foreground/50 dark:text-white/40 font-bold font-display uppercase tracking-widest">Loading Catalog...</p>
          </div>
        ) : filteredReleases.length > 0 ? (
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-14 gap-y-14"
          >
            {filteredReleases.map((rel: any) => (
              <motion.div key={rel.id} variants={itemVariants}>
                <VinylCard
                  id={rel.id}
                  title={rel.title}
                  artist={rel.artist}
                  cover={rel.cover || rel.coverArtUrl || "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=800&q=80"}
                  slug={rel.slug || rel.id}
                  genre={rel.genre}
                  audioUrl={rel.audioUrl}
                  onPlay={(e) => handlePlay(e, rel)}
                  isAdminOrStaff={isAdminOrStaff}
                  onRemove={(e) => handleRemoveRelease(e, rel.id)}
                  onEdit={(e) => handleEditClick(e, rel)}
                />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <div className="py-40 text-center space-y-4">
            <div className="mx-auto flex justify-center">
              <RealIcon name="disc" size={64} className="opacity-70" />
            </div>
            <h3 className="text-2xl font-display font-bold text-foreground/50 dark:text-white/40">No releases found matching your search.</h3>
            <button 
              onClick={() => {setSearchQuery(""); setSelectedGenre("All")}}
              className="text-primary font-bold hover:underline"
            >
              Clear all filters
            </button>
          </div>
        )}

        {/* Add Release Modal (Neubrutalist Pop style) */}
        <AnimatePresence>
          {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsModalOpen(false)}
                className="absolute inset-0 bg-black/85 backdrop-blur-sm"
              />
              <motion.div 
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                className="relative w-full max-w-lg bg-[var(--card-bg)] p-5 sm:p-8 rounded-none border-3 border-[var(--foreground)] shadow-[8px_8px_0px_0px_#f00a88] overflow-y-auto max-h-[90vh] z-10"
              >
                <div className="flex justify-between items-center mb-5 sm:mb-8">
                  <h2 className="text-2xl font-black font-display text-[var(--foreground)]">Add <span className="text-primary">Manual</span> Release</h2>
                  <button onClick={() => setIsModalOpen(false)} className="text-[var(--foreground)]/40 hover:text-[var(--foreground)] transition-colors">
                    <X className="w-6 h-6" />
                  </button>
                </div>

                <form onSubmit={handleAddRelease} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Track Title</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-4 px-6 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans"
                        value={formData.title}
                        onChange={(e) => setFormData({...formData, title: e.target.value})}
                      />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Artist Name(s)</label>
                      <input 
                        type="text" 
                        required
                        placeholder="e.g. Artist A"
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-4 px-6 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans"
                        value={formData.artistName}
                        onChange={(e) => setFormData({...formData, artistName: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Genre</label>
                      <select 
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-4 px-6 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans appearance-none"
                        value={formData.genre}
                        onChange={(e) => setFormData({...formData, genre: e.target.value})}
                      >
                        {genres.filter(g => g !== "All").map(g => <option key={g} value={g} className="bg-[var(--card-bg)] text-[var(--foreground)]">{g}</option>)}
                      </select>
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Release Date</label>
                      <input 
                        type="date" 
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-4 px-6 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans"
                        value={formData.releaseDate}
                        onChange={(e) => setFormData({...formData, releaseDate: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">YouTube Video URL</label>
                     <input 
                       type="url" 
                       required
                       placeholder="https://www.youtube.com/watch?v=..."
                       className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-4 px-6 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans"
                       value={formData.youtubeUrl}
                       onChange={(e) => setFormData({...formData, youtubeUrl: e.target.value})}
                     />
                   </div>

                   <div className="space-y-4">
                     <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Track Artwork (Optional)</label>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       <div className="relative group aspect-square bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none overflow-hidden flex flex-col items-center justify-center p-4">
                         {formData.coverArtUrl ? (
                           <>
                             <img src={formData.coverArtUrl} className="absolute inset-0 w-full h-full object-cover opacity-50" alt="Preview" />
                             <div className="relative z-10 text-center">
                               <Check className="w-8 h-8 text-green-500 mx-auto mb-2" />
                               <p className="text-[10px] font-bold text-[var(--foreground)] uppercase tracking-widest">Ready</p>
                             </div>
                           </>
                         ) : (
                           <>
                             <Upload className="w-8 h-8 text-[var(--foreground)]/20 mb-2" />
                             <p className="text-[10px] font-bold text-[var(--foreground)]/40 uppercase tracking-widest">Upload Image</p>
                           </>
                         )}
                         <input 
                           type="file" 
                           accept="image/*"
                           className="absolute inset-0 opacity-0 cursor-pointer z-20"
                           onChange={handleArtworkUpload}
                           disabled={isUploadingArtwork}
                         />
                         {isUploadingArtwork && (
                           <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-35">
                             <Loader2 className="w-6 h-6 text-primary animate-spin" />
                           </div>
                         )}
                       </div>
                       
                       <div className="flex flex-col justify-center space-y-2">
                         <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/20 ml-2">Or Use Image Link</label>
                         <input 
                           type="url" 
                           placeholder="https://..."
                           className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-4 px-6 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                           value={formData.coverArtUrl}
                           onChange={(e) => setFormData({...formData, coverArtUrl: e.target.value})}
                         />
                       </div>
                     </div>
                   </div>

                   <div className="space-y-4">
                     <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Streaming Platforms (Optional)</label>
                     <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                       <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">Spotify Link</label>
                          <input 
                            type="url" 
                            placeholder="https://..."
                            className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                            value={formData.spotifyUrl}
                            onChange={(e) => setFormData({...formData, spotifyUrl: e.target.value})}
                          />
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">Apple Music Link</label>
                          <input 
                            type="url" 
                            placeholder="https://..."
                            className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                            value={formData.appleMusicUrl}
                            onChange={(e) => setFormData({...formData, appleMusicUrl: e.target.value})}
                          />
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">YouTube Music Link</label>
                          <input 
                            type="url" 
                            placeholder="https://..."
                            className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                            value={formData.ytMusicUrl}
                            onChange={(e) => setFormData({...formData, ytMusicUrl: e.target.value})}
                          />
                       </div>
                       <div className="space-y-1">
                          <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">JioSaavn Link</label>
                          <input 
                            type="url" 
                            placeholder="https://..."
                            className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                            value={formData.jioSaavnUrl}
                            onChange={(e) => setFormData({...formData, jioSaavnUrl: e.target.value})}
                          />
                       </div>
                     </div>
                   </div>

                   <button 
                     type="submit" 
                     disabled={isSubmitting || isUploadingArtwork}
                     className="w-full btn-neubrutalist py-5 rounded-none font-black font-display text-sm tracking-widest uppercase flex items-center justify-center gap-2 disabled:opacity-50"
                   >
                     {isSubmitting ? (
                       <Loader2 className="w-5 h-5 animate-spin" />
                     ) : isUploadingArtwork ? (
                       <><Loader2 className="w-5 h-5 animate-spin" /> UPLOADING ARTWORK...</>
                     ) : (
                       <><Check className="w-5 h-5" /> PUBLISH VIDEO</>
                     )}
                   </button>
                </form>
              </motion.div>
            </div>
          )}
          {editingRelease && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-[var(--card-bg)] border-3 border-[var(--foreground)] p-8 max-w-2xl w-full my-8 space-y-6 relative max-h-[90vh] overflow-y-auto rounded-none shadow-[8px_8px_0px_0px_#00b0fc]"
              >
                <button 
                  type="button"
                  onClick={() => setEditingRelease(null)}
                  className="absolute top-6 right-6 p-2 bg-[var(--background)] border-2 border-[var(--foreground)] text-[var(--foreground)]/70 hover:text-[var(--foreground)] transition-all shadow-[2px_2px_0px_0px_#ff0000]"
                >
                  <X className="w-5 h-5" />
                </button>

                <div>
                  <h2 className="text-2xl font-display font-black text-[var(--foreground)] italic">Edit Public Release</h2>
                  <p className="text-[var(--foreground)]/40 text-xs font-sans">Modify public release details, artwork, and streaming platform links.</p>
                </div>

                <form onSubmit={handleEditReleaseSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Release Title</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] text-xs focus:border-primary outline-none transition-all font-sans"
                        value={editingRelease.title}
                        onChange={(e) => setEditingRelease({...editingRelease, title: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Artist Name</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] text-xs focus:border-primary outline-none transition-all font-sans"
                        value={editingRelease.artistName}
                        onChange={(e) => setEditingRelease({...editingRelease, artistName: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Genre</label>
                      <input 
                        type="text" 
                        required
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] text-xs focus:border-primary outline-none transition-all font-sans"
                        value={editingRelease.genre}
                        onChange={(e) => setEditingRelease({...editingRelease, genre: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Release Date</label>
                      <input 
                        type="date" 
                        required
                        className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] text-xs focus:border-primary outline-none transition-all font-sans"
                        value={editingRelease.releaseDate}
                        onChange={(e) => setEditingRelease({...editingRelease, releaseDate: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">YouTube Video URL</label>
                    <input 
                      type="url" 
                      required
                      className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans"
                      value={editingRelease.youtubeUrl}
                      onChange={(e) => setEditingRelease({...editingRelease, youtubeUrl: e.target.value})}
                    />
                  </div>

                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Track Artwork (Optional)</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="relative group aspect-square bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none overflow-hidden flex flex-col items-center justify-center p-4">
                        {editingRelease.coverArtUrl ? (
                          <>
                            <img src={editingRelease.coverArtUrl} className="absolute inset-0 w-full h-full object-cover opacity-50" alt="Preview" />
                            <div className="relative z-10 text-center">
                              <Check className="w-6 h-6 text-green-500 mx-auto mb-1" />
                              <p className="text-[9px] font-bold text-[var(--foreground)] uppercase tracking-widest">Ready</p>
                            </div>
                          </>
                        ) : (
                          <>
                            <Upload className="w-6 h-6 text-[var(--foreground)]/20 mb-1" />
                            <p className="text-[9px] font-bold text-[var(--foreground)]/40 uppercase tracking-widest">Upload Image</p>
                          </>
                        )}
                        <input 
                          type="file" 
                          accept="image/*"
                          className="absolute inset-0 opacity-0 cursor-pointer z-20"
                          onChange={handleEditArtworkUpload}
                          disabled={isUploadingArtwork}
                        />
                        {isUploadingArtwork && (
                          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-35">
                            <Loader2 className="w-5 h-5 text-primary animate-spin" />
                          </div>
                        )}
                      </div>
                      
                      <div className="flex flex-col justify-center space-y-2">
                        <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/40 ml-2">Or Use Image Link</label>
                        <input 
                          type="url" 
                          placeholder="https://..."
                          className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-3 px-4 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                          value={editingRelease.coverArtUrl}
                          onChange={(e) => setEditingRelease({...editingRelease, coverArtUrl: e.target.value})}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="text-[10px] font-black uppercase tracking-widest text-[var(--foreground)]/50 ml-2">Streaming Platforms (Optional)</label>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">Spotify</label>
                        <input 
                          type="url" 
                          className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-2 px-3 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                          value={editingRelease.spotifyUrl || ""}
                          onChange={(e) => setEditingRelease({...editingRelease, spotifyUrl: e.target.value})}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">Apple Music</label>
                        <input 
                          type="url" 
                          className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-2 px-3 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                          value={editingRelease.appleMusicUrl || ""}
                          onChange={(e) => setEditingRelease({...editingRelease, appleMusicUrl: e.target.value})}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">YouTube Music</label>
                        <input 
                          type="url" 
                          className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-2 px-3 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                          value={editingRelease.ytMusicUrl || ""}
                          onChange={(e) => setEditingRelease({...editingRelease, ytMusicUrl: e.target.value})}
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] font-bold text-[var(--foreground)]/40 ml-2">JioSaavn</label>
                        <input 
                          type="url" 
                          className="w-full bg-[var(--background)] border-2 border-[var(--foreground)] rounded-none py-2 px-3 text-[var(--foreground)] focus:border-primary outline-none transition-all font-sans text-xs"
                          value={editingRelease.jioSaavnUrl || ""}
                          onChange={(e) => setEditingRelease({...editingRelease, jioSaavnUrl: e.target.value})}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 flex gap-4">
                    <button 
                      type="button"
                      onClick={() => setEditingRelease(null)}
                      className="w-1/2 py-4 bg-[var(--background)] border-2 border-[var(--foreground)] text-[var(--foreground)] hover:bg-[var(--foreground)]/5 text-xs font-black uppercase tracking-widest transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      type="submit"
                      disabled={isSubmitting || isUploadingArtwork}
                      className="w-1/2 btn-neubrutalist py-4 rounded-none font-black text-xs uppercase tracking-widest hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                    >
                      {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save Changes"}
                    </button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>

        {/* Newsletter / CTA */}
        <motion.div 
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          className="mt-32 p-12 border-3 border-white bg-[#111113] shadow-[6px_6px_0px_0px_#f00a88] relative overflow-hidden text-center md:text-left rounded-none"
        >
           <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="space-y-2">
                <h2 className="text-3xl font-display font-black text-white">Never Miss a <span className="relative inline-block pr-1 text-secondary">Drop.<ScribbleUnderline color="#f00a88" /></span></h2>
                <p className="text-white/70 max-w-sm font-sans font-semibold text-sm">Get notified about fresh drops, artist signings, and label announcements.</p>
              </div>
              <div className="flex w-full md:w-auto bg-black border-2 border-white rounded-none p-1.5 shadow-[3px_3px_0px_0px_#00b0fc]">
                <input 
                  type="email" 
                  placeholder="Your email address"
                  className="bg-transparent border-none focus:ring-0 text-white px-6 w-full md:w-[300px] font-sans text-sm outline-none font-semibold"
                />
                <button className="btn-neubrutalist px-8 py-3 rounded-none font-bold text-sm whitespace-nowrap shadow-none border-none">
                  Subscribe
                </button>
              </div>
           </div>
           <div className="absolute top-[-50%] right-[-10%] w-[300px] h-[300px] bg-primary/10 rounded-full blur-[80px]"></div>
        </motion.div>
      </div>
    </div>
  );
}
