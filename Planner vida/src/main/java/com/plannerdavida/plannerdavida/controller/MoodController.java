package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.MoodEntry;
import com.plannerdavida.plannerdavida.repository.MoodEntryRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/moods")
public class MoodController {
    private static final Set<String> ALLOWED_MOODS =
            Set.of("happy", "sad", "apathetic", "anxious", "angry", "fatigued");

    private final MoodEntryRepository moods;
    private final UserService users;
    private final Clock clock;

    public MoodController(MoodEntryRepository moods, UserService users, Clock clock) {
        this.moods = moods;
        this.users = users;
        this.clock = clock;
    }

    @GetMapping
    public List<MoodResponse> list() {
        Long userId = users.defaultUser().getId();
        return moods.findByUserIdOrderByRecordedAtDesc(userId)
                .stream()
                .map(MoodController::toResponse)
                .toList();
    }

    @PostMapping
    public MoodResponse create(@RequestBody MoodRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid mood entry");
        }
        validate(request.mood(), request.clientId());
        Long userId = users.defaultUser().getId();

        var existing = moods.findByUserIdAndClientId(userId, request.clientId());
        if (existing.isPresent()) return toResponse(existing.get());

        MoodEntry entry = new MoodEntry();
        entry.setUserId(userId);
        entry.setMood(request.mood());
        entry.setClientId(request.clientId());
        entry.setRecordedAt(request.recordedAt() == null ? clock.instant() : request.recordedAt());
        return toResponse(moods.save(entry));
    }

    @PutMapping("/{id}")
    public MoodResponse update(@PathVariable Long id, @RequestBody MoodUpdateRequest request) {
        if (request == null || request.mood() == null || !ALLOWED_MOODS.contains(request.mood())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid mood");
        }

        MoodEntry entry = moods.findByIdAndUserId(id, users.defaultUser().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        entry.setMood(request.mood());
        return toResponse(moods.save(entry));
    }

    private static void validate(String mood, String clientId) {
        if (mood == null || !ALLOWED_MOODS.contains(mood)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid mood");
        }
        if (clientId == null || clientId.isBlank() || clientId.length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid client id");
        }
    }

    private static MoodResponse toResponse(MoodEntry entry) {
        return new MoodResponse(entry.getId(), entry.getMood(), entry.getRecordedAt());
    }

    public record MoodRequest(String mood, String clientId, Instant recordedAt) {}
    public record MoodUpdateRequest(String mood) {}
    public record MoodResponse(Long id, String mood, Instant recordedAt) {}
}
