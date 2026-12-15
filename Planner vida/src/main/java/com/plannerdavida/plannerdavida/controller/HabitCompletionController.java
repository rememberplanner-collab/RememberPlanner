package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.Habit;
import com.plannerdavida.plannerdavida.entity.HabitCompletion;
import com.plannerdavida.plannerdavida.repository.HabitCompletionRepository;
import com.plannerdavida.plannerdavida.repository.HabitRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/habits")
public class HabitCompletionController {

    private final HabitRepository habits;
    private final HabitCompletionRepository completions;
    private final UserService users;

    public HabitCompletionController(
            HabitRepository habits,
            HabitCompletionRepository completions,
            UserService users
    ) {
        this.habits = habits;
        this.completions = completions;
        this.users = users;
    }

    @GetMapping("/completions")
    public List<CompletionResponse> day(@RequestParam LocalDate date) {
        return completions
                .findByCompletionDate(date, users.defaultUser().getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @GetMapping("/completions/month")
    public List<CompletionResponse> month(
            @RequestParam LocalDate start,
            @RequestParam LocalDate end
    ) {
        return completions
                .findByCompletionDateBetween(start, end, users.defaultUser().getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Remove todas as marcações dos hábitos, sem apagar os hábitos.
     * Retorna a quantidade de marcações removidas para facilitar a conferência.
     */
    @DeleteMapping("/completions/clear")
    @Transactional
    public String clearAllCompletions() {
        Long userId = users.defaultUser().getId();
        long total = completions.countByHabitUserId(userId);

        if (total > 0) {
            completions.deleteAllByHabitUserId(userId);
        }

        return "Marcações removidas: " + total;
    }

    @PostMapping("/{id}/completion")
    public CompletionResponse toggle(
            @PathVariable Long id,
            @RequestParam LocalDate date
    ) {
        if (date.isAfter(LocalDate.now())) {
            throw new IllegalArgumentException("Não é permitido marcar hábitos em dias futuros.");
        }

        Long userId = users.defaultUser().getId();
        var existing = completions.findByHabitIdAndCompletionDateAndHabitUserId(id, date, userId);

        if (existing.isPresent()) {
            completions.delete(existing.get());
            return null;
        }

        Habit habit = habits.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        HabitCompletion completion = new HabitCompletion();
        completion.setHabit(habit);
        completion.setCompletionDate(date);

        HabitCompletion saved = completions.save(completion);

        return new CompletionResponse(
                saved.getId(),
                new HabitReference(habit.getId(), habit.getName()),
                saved.getCompletionDate()
        );
    }

    private CompletionResponse toResponse(HabitCompletion completion) {
        Habit habit = completion.getHabit();

        return new CompletionResponse(
                completion.getId(),
                new HabitReference(habit.getId(), habit.getName()),
                completion.getCompletionDate()
        );
    }

    public record CompletionResponse(
            Long id,
            HabitReference habit,
            LocalDate completionDate
    ) {}

    public record HabitReference(
            Long id,
            String name
    ) {}
}
