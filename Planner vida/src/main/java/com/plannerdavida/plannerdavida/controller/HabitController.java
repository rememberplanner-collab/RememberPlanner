package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.Habit;
import com.plannerdavida.plannerdavida.repository.HabitRepository;
import com.plannerdavida.plannerdavida.repository.HabitCompletionRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/habits")
public class HabitController {

    private final HabitRepository repository;
    private final UserService users;
    private final HabitCompletionRepository completions;

    public HabitController(
            HabitRepository repository,
            UserService users,
            HabitCompletionRepository completions
    ) {
        this.repository = repository;
        this.users = users;
        this.completions = completions;
    }

    @GetMapping
    public List<HabitResponse> all() {
        Long userId = users.defaultUser().getId();
        return repository
                .findByUserIdAndActiveTrueOrderByIdAsc(userId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @PostMapping
    public HabitResponse create(@RequestBody Habit item) {
        item.setUser(users.defaultUser());
        item.setActive(true);
        return toResponse(repository.save(item));
    }

    @PutMapping("/{id}")
    public HabitResponse update(@PathVariable Long id, @RequestBody Habit data) {
        Long userId = users.defaultUser().getId();
        Habit habit = repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        habit.setName(data.getName());
        habit.setDescription(data.getDescription());
        habit.setActive(data.isActive());
        return toResponse(repository.save(habit));
    }

    @DeleteMapping("/{id}")
    @Transactional
    public void delete(@PathVariable Long id) {
        Long userId = users.defaultUser().getId();
        Habit habit = repository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        completions.deleteByHabitId(id);
        repository.delete(habit);
    }

    private HabitResponse toResponse(Habit habit) {
        return new HabitResponse(
                habit.getId(),
                habit.getName(),
                habit.getDescription(),
                habit.isActive()
        );
    }

    public record HabitResponse(
            Long id,
            String name,
            String description,
            boolean active
    ) {}
}
