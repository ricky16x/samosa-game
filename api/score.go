package handler

import (
	"encoding/json"
	"net/http"
	"os"
	"sort"
	"strconv"
	"strings"
	"time"
)

// A slow database must not hold the player's request until the function times out
var kvClient = &http.Client{Timeout: 4 * time.Second}

type scoreRequest struct {
	Tag        string `json:"tag"`
	Score      int    `json:"score"`
	Deliveries int    `json:"deliveries"`
}

type boardEntry struct {
	Tag        string `json:"tag"`
	Score      int    `json:"score"`
	Deliveries int    `json:"deliveries"`
}

func sanitizeTag(t string) string {
	t = strings.ToUpper(strings.TrimSpace(t))
	out := make([]byte, 0, 3)
	for i := 0; i < len(t) && len(out) < 3; i++ {
		c := t[i]
		if (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') {
			out = append(out, c)
		}
	}
	if len(out) == 0 {
		return "DEL"
	}
	return string(out)
}

func Handler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", "no-store")

	kvURL := os.Getenv("KV_REST_API_URL")
	kvToken := os.Getenv("KV_REST_API_TOKEN")

	if r.Method == http.MethodGet {
		if kvURL != "" && kvToken != "" {
			if entries, ok := fetchKVBoard(kvURL, kvToken); ok {
				_ = json.NewEncoder(w).Encode(map[string]interface{}{"entries": entries, "shared": true})
				return
			}
		}
		_ = json.NewEncoder(w).Encode(map[string]interface{}{"entries": []boardEntry{}, "shared": false})
		return
	}

	if r.Method != http.MethodPost {
		w.WriteHeader(http.StatusMethodNotAllowed)
		_ = json.NewEncoder(w).Encode(map[string]string{"error": "GET or POST /api/score"})
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 1024)
	var input scoreRequest
	if err := json.NewDecoder(r.Body).Decode(&input); err != nil {
		http.Error(w, `{"error":"invalid JSON"}`, http.StatusBadRequest)
		return
	}
	if input.Score < 0 || input.Score > 10000000 || input.Deliveries < 0 || input.Deliveries > 9999 {
		http.Error(w, `{"error":"score out of range"}`, http.StatusBadRequest)
		return
	}

	tag := sanitizeTag(input.Tag)
	if kvURL != "" && kvToken != "" {
		saveKVScore(kvURL, kvToken, boardEntry{Tag: tag, Score: input.Score, Deliveries: input.Deliveries})
	}

	w.WriteHeader(http.StatusOK)
	_ = json.NewEncoder(w).Encode(map[string]interface{}{
		"accepted":   true,
		"tag":        tag,
		"score":      input.Score,
		"deliveries": input.Deliveries,
		"message":    "Nice run, delivery legend!",
	})
}

func fetchKVBoard(kvURL, kvToken string) ([]boardEntry, bool) {
	req, err := http.NewRequest(http.MethodGet, strings.TrimRight(kvURL, "/")+"/zrevrange/samosa_board/0/9/WITHSCORES", nil)
	if err != nil {
		return nil, false
	}
	req.Header.Set("Authorization", "Bearer "+kvToken)
	resp, err := kvClient.Do(req)
	if err != nil {
		return nil, false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, false
	}

	var raw struct {
		Result []string `json:"result"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&raw); err != nil {
		return nil, false
	}
	entries := make([]boardEntry, 0, len(raw.Result)/2)
	for i := 0; i+1 < len(raw.Result); i += 2 {
		parts := strings.SplitN(raw.Result[i], ":", 2)
		sc, _ := strconv.Atoi(raw.Result[i+1])
		del := 0
		if len(parts) == 2 {
			del, _ = strconv.Atoi(parts[1])
		}
		entries = append(entries, boardEntry{Tag: sanitizeTag(parts[0]), Score: sc, Deliveries: del})
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].Score > entries[j].Score })
	return entries, true
}

// GT keeps the higher score when the same tag and delivery count is saved again
func saveKVScore(kvURL, kvToken string, e boardEntry) {
	member := e.Tag + ":" + strconv.Itoa(e.Deliveries)
	u := strings.TrimRight(kvURL, "/") + "/zadd/samosa_board/GT/" + strconv.Itoa(e.Score) + "/" + member
	req, err := http.NewRequest(http.MethodPost, u, nil)
	if err != nil {
		return
	}
	req.Header.Set("Authorization", "Bearer "+kvToken)
	resp, err := kvClient.Do(req)
	if err == nil {
		resp.Body.Close()
	}
}
