package main

import (
	"bytes"
	"crypto/sha256"
	"errors"
	"fmt"
	"io/fs"
	"mime"
	"net/http"
	"path"
	"strings"
	"time"
)

const (
	headersFile  = "_headers"
	notFoundFile = "404.html"
	indexFile    = "index.html"
	revalidate   = "public, max-age=0, must-revalidate"
)

type page struct {
	body        []byte
	contentType string
	tag         string
}

type site struct {
	rules     []headerRule
	pages     map[string]page
	redirects map[string]string
	notFound  map[string]page
}

func readSite(files fs.FS) (*site, error) {
	loaded := &site{
		pages:     map[string]page{},
		redirects: map[string]string{},
		notFound:  map[string]page{},
	}
	err := fs.WalkDir(files, ".", func(name string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return err
		}
		body, err := fs.ReadFile(files, name)
		if err != nil {
			return err
		}
		return loaded.add(name, body)
	})
	if err != nil {
		return nil, err
	}
	if _, found := loaded.notFound["/"]; !found {
		return nil, errors.New(notFoundFile + " is missing")
	}
	if len(loaded.rules) == 0 {
		return nil, errors.New(headersFile + " is missing or empty")
	}
	return loaded, nil
}

func (s *site) add(name string, body []byte) error {
	if name == headersFile {
		rules, err := parseHeaders(string(body))
		s.rules = rules
		return err
	}
	content := page{
		body:        body,
		contentType: mime.TypeByExtension(path.Ext(name)),
		tag:         fmt.Sprintf("%q", fmt.Sprintf("%x", sha256.Sum256(body))[:32]),
	}
	if content.contentType == "" {
		content.contentType = http.DetectContentType(body)
	}
	address := "/" + name
	folder, file := path.Split(address)
	switch file {
	case notFoundFile:
		s.notFound[folder] = content
	case indexFile:
		s.pages[folder] = content
		s.redirects[address] = folder
		s.redirects[strings.TrimSuffix(folder, "/")] = folder
	default:
		s.pages[address] = content
	}
	return nil
}

func (s *site) ServeHTTP(response http.ResponseWriter, request *http.Request) {
	address := request.URL.Path
	headers := response.Header()
	headers.Set("Cache-Control", revalidate)
	for name, values := range headersFor(s.rules, address) {
		headers[name] = values
	}
	if request.Method != http.MethodGet && request.Method != http.MethodHead {
		headers.Set("Allow", "GET, HEAD")
		response.WriteHeader(http.StatusMethodNotAllowed)
		return
	}
	if found, exists := s.pages[address]; exists {
		headers.Set("Content-Type", found.contentType)
		headers.Set("ETag", found.tag)
		http.ServeContent(response, request, "", time.Time{}, bytes.NewReader(found.body))
		return
	}
	if target, exists := s.redirects[address]; exists {
		if request.URL.RawQuery != "" {
			target += "?" + request.URL.RawQuery
		}
		headers.Set("Location", target)
		response.WriteHeader(http.StatusTemporaryRedirect)
		return
	}
	s.serveNotFound(response, address)
}

func (s *site) serveNotFound(response http.ResponseWriter, address string) {
	nearest := "/"
	for folder := range s.notFound {
		if strings.HasPrefix(address, folder) && len(folder) > len(nearest) {
			nearest = folder
		}
	}
	missing := s.notFound[nearest]
	response.Header().Set("Cache-Control", revalidate)
	response.Header().Set("Content-Type", missing.contentType)
	response.WriteHeader(http.StatusNotFound)
	_, _ = response.Write(missing.body)
}
