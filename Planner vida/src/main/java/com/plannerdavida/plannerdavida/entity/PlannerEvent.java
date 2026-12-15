package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name="planner_events")
public class PlannerEvent {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String title;
 private String description;
 @Column(nullable=false) private LocalDate eventDate;
 private LocalTime startTime;
 private LocalTime endTime;
 private String icon;
 @Column(nullable=false, length=20) private String urgency="good";
 private boolean completed=false;
 @JsonIgnore
 @ManyToOne(fetch=FetchType.LAZY, optional=false)
 @JoinColumn(name="user_id") private User user;

 public PlannerEvent() {}
 public Long getId(){return id;} public String getTitle(){return title;} public void setTitle(String v){title=v;}
 public String getDescription(){return description;} public void setDescription(String v){description=v;}
 public LocalDate getEventDate(){return eventDate;} public void setEventDate(LocalDate v){eventDate=v;}
 public LocalTime getStartTime(){return startTime;} public void setStartTime(LocalTime v){startTime=v;}
 public LocalTime getEndTime(){return endTime;} public void setEndTime(LocalTime v){endTime=v;}
 public String getIcon(){return icon;} public void setIcon(String v){icon=v;}
 public String getUrgency(){return urgency;} public void setUrgency(String v){urgency=v == null || v.isBlank() ? "good" : v;}
 public boolean isCompleted(){return completed;} public void setCompleted(boolean v){completed=v;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}
