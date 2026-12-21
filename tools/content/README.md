Content preparation is isolated from the running application. Game-specific scripts live beside that game under `backend/src/models/games/<game>/tools`; readings are in that game’s `content` folder. Shared vocabulary reference material lives under `games/shared/content`.

These are preserved authoring tools, not admin screens. They must be run explicitly against local inputs, reviewed, and versioned before content is used. Browser ingestion expects `BROWSER_SOURCE_CATALOG` pointing to a supplied local catalog; WPM ingestion takes a local input folder. Scripts never receive production Cloudflare bindings.

The older unified-vocabulary and video-syllabus builders remain here as isolated reference workflows. Their historical input mappings still need adaptation and review; they are not part of the application build. No content is regenerated automatically during migration.

The exam extension can be packaged locally with `python3 tools/content/package-exam-monitor.py`. It writes only this checkout’s `frontend/public/downloads` directory. The extension’s Chrome permissions still need final V5 origin review before deployment.
