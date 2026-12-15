package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalTime;

@Entity
@Table(name = "recurring_magnets")
public class RecurringMagnet {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(length = 1000)
    private String description;

    @Column(nullable = false, length = 80)
    private String icon = "📌";

    @Column(nullable = false, length = 20)
    private String urgency = "good";

    private LocalTime startTime;
    private LocalTime endTime;

    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    public Long getId() { return id; }
    public String getTitle() { return title; }
    public void setTitle(String value) { title = value; }
    public String getDescription() { return description; }
    public void setDescription(String value) { description = value; }
    public String getIcon() { return icon; }
    public void setIcon(String value) { icon = value == null || value.isBlank() ? "📌" : value; }
    public String getUrgency() { return urgency; }
    public void setUrgency(String value) { urgency = value == null || value.isBlank() ? "good" : value; }
    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime value) { startTime = value; }
    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime value) { endTime = value; }
    public User getUser() { return user; }
    public void setUser(User value) { user = value; }
}
