package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.repository.*;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final UserService users;
    private final PlannerEventRepository events;
    private final PriorityRepository priorities;
    private final DailyGoalRepository dailyGoals;
    private final HabitRepository habits;
    private final HabitCompletionRepository completions;
    private final MedicationRepository medications;
    private final MedicationTakenRepository taken;
    private final MetricEntryRepository metrics;
    private final ReminderRepository reminders;

    public DashboardController(
            UserService users,
            PlannerEventRepository events,
            PriorityRepository priorities,
            DailyGoalRepository dailyGoals,
            HabitRepository habits,
            HabitCompletionRepository completions,
            MedicationRepository medications,
            MedicationTakenRepository taken,
            MetricEntryRepository metrics,
            ReminderRepository reminders
    ) {
        this.users = users;
        this.events = events;
        this.priorities = priorities;
        this.dailyGoals = dailyGoals;
        this.habits = habits;
        this.completions = completions;
        this.medications = medications;
        this.taken = taken;
        this.metrics = metrics;
        this.reminders = reminders;
    }

    @GetMapping("/today")
    public Map<String, Object> today(@RequestParam(required = false) LocalDate date) {
        LocalDate d = date == null ? LocalDate.now() : date;
        Long uid = users.defaultUser().getId();

        var habitList = habits.findByUserIdAndActiveTrueOrderByIdAsc(uid);
        var done = new HashSet<>(
                completions.findCompletedHabitIdsByDate(d, uid)
        );

        var medicationList = medications.findByUserIdAndActiveTrueOrderByTimeAsc(uid);
        var takenIds = new HashSet<>(
                taken.findByMedicationUserIdAndTakenDate(uid, d)
                        .stream()
                        .map(x -> x.getMedication().getId())
                        .toList()
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("date", d);
        out.put("user", Map.of("name", users.defaultUser().getName()));
        out.put("events", events.findByUserIdAndEventDateOrderByStartTimeAsc(uid, d));
        out.put("priorities", priorities.findByUserIdAndPriorityDateOrderByIdAsc(uid, d));
        out.put("dailyGoals", dailyGoals.findByUserIdAndGoalDateOrderByIdAsc(uid, d));
        out.put(
                "habits",
                habitList.stream()
                        .map(h -> Map.of(
                                "id", h.getId(),
                                "name", h.getName(),
                                "completed", done.contains(h.getId())
                        ))
                        .toList()
        );
        out.put(
                "medications",
                medicationList.stream()
                        .map(m -> Map.of(
                                "id", m.getId(),
                                "name", m.getName(),
                                "time", m.getTime(),
                                "taken", takenIds.contains(m.getId())
                        ))
                        .toList()
        );
        out.put("metrics", metrics.findByUserIdAndEntryDate(uid, d));
        out.put(
                "reminders",
                reminders.findByUserIdAndReminderDateGreaterThanEqualOrderByReminderDateAscReminderTimeAsc(uid, d)
                        .stream()
                        .limit(5)
                        .toList()
        );

        return out;
    }
}
