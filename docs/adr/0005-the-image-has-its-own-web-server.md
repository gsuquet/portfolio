# The image has its own web server

The container image runs a small Go program on an empty base, with no dependency outside Go's standard library. Ready
made servers could not read `public/_headers` or pick the French not found page, so the security policy would have been
written twice. The smallest one we compared, static-web-server, is 3.8 MB compressed before adding the site. Ours is 2.3
MB with it.

The program reads the site into memory when it starts and answers only from that list, so a request never reaches the
file system. It refuses to start on a rule in `_headers` that it does not understand, and skips the rules for another
host. The browser tests run against both Cloudflare's local server and the image, which keeps the pages, redirects and security headers of the two alike.
