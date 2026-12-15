package com.plannerdavida.plannerdavida.entity;

import jakarta.persistence.*;

import java.time.LocalDate;

@Entity
@Table(name = "habit_completions", uniqueConstraints = @UniqueConstraint(columnNames = {"habit_id", "completion_date"}))
public class HabitCompletion {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "habit_id")
    private Habit habit;
    @Column(name = "completion_date", nullable = false)
    private LocalDate completionDate;

    public HabitCompletion() {
    }

    public Long getId() {
        return id;
    }

    public Habit getHabit() {
        return habit;
    }

    public void setHabit(Habit v) {
        habit = v;
    }

    public LocalDate getCompletionDate() {
        return completionDate;
    }

    public void setCompletionDate(LocalDate v) {
        completionDate = v;
    }
}
