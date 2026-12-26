package main

import (
	"fmt"
	"net/http"
	"strings"
)

type headerRule struct {
	path   string
	prefix bool
	values http.Header
}

func (rule headerRule) matches(path string) bool {
	if rule.prefix {
		return strings.HasPrefix(path, rule.path)
	}
	return path == rule.path
}

func headersFor(rules []headerRule, path string) http.Header {
	headers := http.Header{}
	for _, rule := range rules {
		if rule.matches(path) {
			for name, values := range rule.values {
				headers[name] = append(headers[name], values...)
			}
		}
	}
	return headers
}

func parseHeaders(source string) ([]headerRule, error) {
	var rules []headerRule
	for number, line := range strings.Split(source, "\n") {
		text := strings.TrimSpace(line)
		if text == "" {
			continue
		}
		if line == text {
			path, prefix := strings.CutSuffix(text, "*")
			rules = append(rules, headerRule{path, prefix, http.Header{}})
			continue
		}
		name, value, found := strings.Cut(text, ":")
		if !found || len(rules) == 0 {
			return nil, fmt.Errorf("_headers line %d: expected a path, or a header below one", number+1)
		}
		rules[len(rules)-1].values.Set(name, strings.TrimSpace(value))
	}
	return keepPaths(rules)
}

func keepPaths(rules []headerRule) ([]headerRule, error) {
	var kept []headerRule
	for _, rule := range rules {
		if strings.HasPrefix(rule.path, "https://") {
			continue
		}
		if !strings.HasPrefix(rule.path, "/") || strings.ContainsAny(rule.path, "*:") {
			return nil, fmt.Errorf("_headers: the path %q is not supported", rule.path)
		}
		kept = append(kept, rule)
	}
	return kept, nil
}
