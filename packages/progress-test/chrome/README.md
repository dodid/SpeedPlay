# MOOC Progress Reporter Test

Start the video and manually tap its Pause control once. The extension learns
the exact live control from that trusted click, resumes playback, then reuses
that same UI path every two seconds. This avoids assumptions about which player
implementation or CSS classes the activity uses.

The status badge at the top of the page shows each checkpoint number and media
position. Disable SpeedPlay while running this diagnostic extension
so its requests are easy to identify.
