# Production queue

Open [PRODUCTION_QUEUE.csv](PRODUCTION_QUEUE.csv) and filter by archive. Each row contains one complete prompt and its exact archive path. Follow [the art brief](ART_BRIEF.md) for visual references, content exclusions and final checks. The accuracy batches replace existing art using [the second review](BATCH02_FEEDBACK.md). Keep those separate for approval before overwriting accepted art.

1. Start with priority-one portraits, towns and landmarks. Work one archive at a time. Use the accepted pilot as the style reference. Inspect each 64 px preview alongside it. Check public-domain portrait references and retain their provenance.
2. Confirm dimensions and anchors before packing. Exclude symbols, text and emblems. Keep the art/ folder in each ZIP and stay below 300 MB.
3. Import accepted archives with `python3 scripts/import_art.py archive.zip`. Run `python3 scripts/art_status.py` and regenerate the queue with `python3 scripts/art_batches.py`. The ten accuracy jobs remain listed until the owner signs them off and removes them from the feedback table.

The new alpine, airborne and infantry trios, two cavalry figures and seven terrain marks were generated for this project and imported with the repository pipeline. Check their historical styling at full size before final art approval.
