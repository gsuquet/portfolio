package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

const headers = `/*
  X-Frame-Options: DENY

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/work/
  X-Frame-Options: SAMEORIGIN
  X-Only: work

https://:worker.:account.workers.dev/*
  X-Robots-Tag: noindex
`

func files() fstest.MapFS {
	site := fstest.MapFS{}
	for name, body := range map[string]string{
		"_headers":          headers,
		"404.html":          "not found",
		"fr/404.html":       "introuvable",
		"index.html":        "home",
		"work/index.html":   "work",
		"cv/cv.pdf":         "%PDF-1.7",
		"_astro/font.woff2": "wOF2",
	} {
		site[name] = &fstest.MapFile{Data: []byte(body)}
	}
	return site
}

func request(t *testing.T, method, target string, sent http.Header) *httptest.ResponseRecorder {
	t.Helper()
	site, err := readSite(files())
	if err != nil {
		t.Fatal(err)
	}
	response := httptest.NewRecorder()
	incoming := httptest.NewRequest(method, "http://site.test/", nil)
	incoming.URL.Path = target
	incoming.Header = sent
	site.ServeHTTP(response, incoming)
	return response
}

func TestAnswers(t *testing.T) {
	for _, expected := range []struct {
		target, body, location string
		status                 int
	}{
		{target: "/", status: 200, body: "home"},
		{target: "/work/", status: 200, body: "work"},
		{target: "/work", status: 307, location: "/work/"},
		{target: "/work/index.html", status: 307, location: "/work/"},
		{target: "/index.html", status: 307, location: "/"},
		{target: "/nowhere/", status: 404, body: "not found"},
		{target: "/fr/nulle-part/", status: 404, body: "introuvable"},
		{target: "/cv/", status: 404, body: "not found"},
		{target: "/_headers", status: 404, body: "not found"},
		{target: "/404.html", status: 404, body: "not found"},
		{target: "/work/../../etc/passwd", status: 404, body: "not found"},
		{target: "//example.com/", status: 404, body: "not found"},
	} {
		t.Run(expected.target, func(t *testing.T) {
			response := request(t, http.MethodGet, expected.target, nil)
			if response.Code != expected.status {
				t.Errorf("status %d, expected %d", response.Code, expected.status)
			}
			if body := response.Body.String(); body != expected.body {
				t.Errorf("body %q, expected %q", body, expected.body)
			}
			if location := response.Header().Get("Location"); location != expected.location {
				t.Errorf("location %q, expected %q", location, expected.location)
			}
			if response.Header().Get("X-Frame-Options") != "DENY" {
				t.Error("the security headers are missing")
			}
			if response.Header().Get("X-Robots-Tag") != "" {
				t.Error("a header for another host is sent")
			}
		})
	}
}

func TestTypesAndCaching(t *testing.T) {
	const immutable = "public, max-age=31536000, immutable"
	for target, expected := range map[string][2]string{
		"/":                   {"text/html; charset=utf-8", revalidate},
		"/cv/cv.pdf":          {"application/pdf", revalidate},
		"/_astro/font.woff2":  {"font/woff2", immutable},
		"/_astro/missing.css": {"text/html; charset=utf-8", revalidate},
	} {
		sent := request(t, http.MethodGet, target, nil).Header()
		if actual := [2]string{sent.Get("Content-Type"), sent.Get("Cache-Control")}; actual != expected {
			t.Errorf("%s: %q, expected %q", target, actual, expected)
		}
	}
}

func TestKnownPageIsNotSentAgain(t *testing.T) {
	tag := request(t, http.MethodGet, "/", nil).Header().Get("ETag")
	response := request(t, http.MethodGet, "/", http.Header{"If-None-Match": {tag}})
	if tag == "" || response.Code != http.StatusNotModified {
		t.Errorf("tag %q, status %d", tag, response.Code)
	}
}

func TestCombinesTheRulesOfAnAddress(t *testing.T) {
	work := request(t, http.MethodGet, "/work/", nil).Header()
	if work.Get("X-Only") != "work" || len(work.Values("X-Frame-Options")) != 2 {
		t.Errorf("unexpected headers %v", work)
	}
	if home := request(t, http.MethodGet, "/", nil).Header(); home.Get("X-Only") != "" {
		t.Error("the header of one address is sent for another")
	}
}

func TestOnlyReads(t *testing.T) {
	if response := request(t, http.MethodPost, "/", nil); response.Code != http.StatusMethodNotAllowed {
		t.Errorf("status %d for POST", response.Code)
	} else if allowed := response.Header().Get("Allow"); allowed != "GET, HEAD" {
		t.Errorf("POST is told that %q is allowed", allowed)
	}
	if response := request(t, http.MethodHead, "/", nil); response.Code != 200 || response.Body.Len() != 0 {
		t.Errorf("status %d and %d bytes for HEAD", response.Code, response.Body.Len())
	}
}

func TestRefusesAnIncompleteSite(t *testing.T) {
	for _, missing := range []string{"_headers", "404.html"} {
		site := files()
		delete(site, missing)
		if _, err := readSite(site); err == nil {
			t.Errorf("a site without %s is accepted", missing)
		}
	}
	for _, unsupported := range []string{"/*/x\n  A: b\n", "/:page\n  A: b\n", "  A: b\n", "/\n  A\n"} {
		if _, err := parseHeaders(unsupported); err == nil {
			t.Errorf("%q is accepted", unsupported)
		}
	}
}
