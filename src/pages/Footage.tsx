
import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import { Play, Video, Radio, Search, Clock, MapPin } from "lucide-react";

type FootageRecord = {
  id: string;
  site_id: string;
  incident_type: string;
  description: string | null;
  image_url: string | null;
  video_url: string | null;
  created_at: string;
};

type SiteRecord = {
  id: string;
  name: string;
};

type FootageProps = {
  profile: {
    id: string;
    role: string | null;
  } | null;
};

type FootageTab = "videos" | "live";

export default function Footage({ profile }: FootageProps) {
  const [footage, setFootage] = useState<FootageRecord[]>([]);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<FootageTab>("videos");
  const [selectedVideo, setSelectedVideo] =
    useState<FootageRecord | null>(null);
  const [search, setSearch] = useState("");
  const [selectedSite, setSelectedSite] = useState("all");

  useEffect(() => {
    async function loadFootage() {
      if (!profile) {
        setFootage([]);
        setSites([]);
        setSelectedVideo(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      try {
        let siteQuery = supabase.from("sites").select("id, name");

        if (profile.role === "Client") {
          siteQuery = siteQuery.eq("client_id", profile.id);
        } else if (profile.role === "Supervisor") {
          siteQuery = siteQuery.eq("supervisor_id", profile.id);
        }

        const { data: siteData, error: siteError } = await siteQuery;

        if (siteError) throw siteError;

        const allowedSites = siteData ?? [];
        const { data: testVideos, error: testError } = await supabase
  .from("incident_logs")
  .select("id, site_id, incident_type, video_url")
  .not("video_url", "is", null);

console.log("USER ROLE:", profile.role);
console.log("ALLOWED SITES:", allowedSites);
console.log("DIRECT VIDEO RECORDS:", testVideos);
console.log("DIRECT VIDEO ERROR:", testError);
        setSites(allowedSites);

        if (allowedSites.length === 0) {
          setFootage([]);
          setSelectedVideo(null);
          return;
        }

        const { data, error: footageError } = await supabase
          .from("incident_logs")
          .select(
            "id, site_id, incident_type, description, image_url, video_url, created_at"
          )
          .in(
            "site_id",
            allowedSites.map((site) => site.id)
          )
          .not("video_url", "is", null)
          .order("created_at", { ascending: false });

        if (footageError) throw footageError;

       const recordings = data ?? [];

console.log("Allowed sites:", allowedSites);
console.log("Supabase footage records:", recordings);
console.log("Footage query error:", footageError);

setFootage(recordings);
setSelectedVideo(recordings[0] ?? null);
      } catch (err) {
        console.error("Failed to load footage:", err);
        setError("Unable to load footage. Please try again.");
      } finally {
        setLoading(false);
      }
    }

    void loadFootage();
  }, [profile]);

  const siteName = (siteId: string) =>
    sites.find((site) => site.id === siteId)?.name ?? "Unknown site";

  const filteredVideos = useMemo(() => {
    return footage.filter((item) => {
      const matchesSearch =
        item.incident_type?.toLowerCase().includes(search.toLowerCase()) ||
        item.description?.toLowerCase().includes(search.toLowerCase()) ||
        siteName(item.site_id).toLowerCase().includes(search.toLowerCase());

      const matchesSite =
        selectedSite === "all" || item.site_id === selectedSite;

      return matchesSearch && matchesSite;
    });
  }, [footage, search, selectedSite, sites]);

  useEffect(() => {
    if (
      selectedVideo &&
      !filteredVideos.some((item) => item.id === selectedVideo.id)
    ) {
      setSelectedVideo(filteredVideos[0] ?? null);
    }
  }, [filteredVideos, selectedVideo]);

  return (
    <section className="page footage-page">
      <div className="page-header">
        <div>
          <p className="footage-eyebrow">FOOTAGE LIBRARY</p>
          <h1>Footage</h1>
          <p>Browse recordings and video evidence from NGAO Sentinel.</p>
        </div>
      </div>

      <div className="footage-main-tabs" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === "videos"}
          className={activeTab === "videos" ? "active" : ""}
          onClick={() => setActiveTab("videos")}
        >
          <Video size={17} />
          Videos
        </button>

        <button
          role="tab"
          aria-selected={activeTab === "live"}
          className={activeTab === "live" ? "active" : ""}
          onClick={() => setActiveTab("live")}
        >
          <Radio size={17} />
          Live Cameras
        </button>
      </div>

      {activeTab === "live" ? (
        <div className="footage-live-panel">
          <div className="footage-live-icon">
            <Radio size={30} />
          </div>
          <h2>Live Camera Monitoring</h2>
          <span className="footage-status">
            <span className="footage-status-dot" />
            Live streaming not connected
          </span>
          <p>
            Live camera feeds will appear here once the body cameras and
            streaming server are connected to NGAO Sentinel.
          </p>
        </div>
      ) : (
        <>
          <div className="footage-toolbar">
            <div className="footage-search">
              <Search size={17} />
              <input
                type="text"
                placeholder="Search by video name, incident or site..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={selectedSite}
              onChange={(e) => setSelectedSite(e.target.value)}
              aria-label="Filter by site"
            >
              <option value="all">All Sites</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <p>Loading recordings...</p>
          ) : error ? (
            <p role="alert">{error}</p>
          ) : (
            <div className="footage-workspace">
              <div className="footage-library">
                <div className="footage-library-header">
                  <div>
                    <h2>Videos</h2>
                    <p>{filteredVideos.length} recordings</p>
                  </div>
                </div>

                {filteredVideos.length === 0 ? (
                  <div className="footage-no-videos">
                    <Video size={32} />
                    <p>No recordings found</p>
                    <small>
                      Videos linked to incidents will appear here.
                    </small>
                  </div>
                ) : (
                  <div className="footage-video-list">
                    {filteredVideos.map((item) => (
                      <button
                        key={item.id}
                        className={
                          selectedVideo?.id === item.id
                            ? "footage-video-item selected"
                            : "footage-video-item"
                        }
                        onClick={() => setSelectedVideo(item)}
                      >
                        <div className="footage-video-thumbnail">
                          <Play size={25} fill="white" />
                        </div>

                        <div className="footage-video-details">
                          <strong>
                            {item.description || item.incident_type || "Incident video"}
                          </strong>
                          <span>{item.incident_type}</span>
                          <small>
                            <MapPin size={12} />
                            {siteName(item.site_id)}
                          </small>
                          <small>
                            <Clock size={12} />
                            {new Date(item.created_at).toLocaleString()}
                          </small>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="footage-preview">
                <div className="footage-preview-header">
                  <div>
                    <p>VIDEO PREVIEW</p>
                    <h2>
                      {selectedVideo
                        ? selectedVideo.description ||
                          selectedVideo.incident_type ||
                          "Incident recording"
                        : "No video selected"}
                    </h2>
                  </div>
                </div>

                {selectedVideo?.video_url ? (
                  <video
                    key={selectedVideo.id}
                    controls
                    preload="metadata"
                    src={selectedVideo.video_url}
                  >
                    Your browser does not support video playback.
                  </video>
                ) : (
                  <div className="footage-preview-empty">
                    <Video size={40} />
                    <p>Select a recording to preview it</p>
                  </div>
                )}

                {selectedVideo && (
                  <div className="footage-preview-info">
                    <span>{siteName(selectedVideo.site_id)}</span>
                    <span>
                      {new Date(selectedVideo.created_at).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
