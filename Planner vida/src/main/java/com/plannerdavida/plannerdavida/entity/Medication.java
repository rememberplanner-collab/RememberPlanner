package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity @Table(name="medications")
public class Medication {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String name;
 @Column(nullable=false) private LocalTime time;
 @Column(length=120) private String dosage;
 @Column(length=120) private String quantity;
 @Column(length=120) private String frequency;
 private LocalDate startDate;
 private LocalDate endDate;
 @Column(length=1000) private String notes;
 @Column(length=30) private String notificationType;
 private boolean active=true;
 @JsonIgnore @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private User user;

 public Medication() {}
 public Long getId(){return id;} public String getName(){return name;} public void setName(String v){name=v;}
 public LocalTime getTime(){return time;} public void setTime(LocalTime v){time=v;}
 public String getDosage(){return dosage;} public void setDosage(String v){dosage=v;}
 public String getQuantity(){return quantity;} public void setQuantity(String v){quantity=v;}
 public String getFrequency(){return frequency;} public void setFrequency(String v){frequency=v;}
 public LocalDate getStartDate(){return startDate;} public void setStartDate(LocalDate v){startDate=v;}
 public LocalDate getEndDate(){return endDate;} public void setEndDate(LocalDate v){endDate=v;}
 public String getNotes(){return notes;} public void setNotes(String v){notes=v;}
 public String getNotificationType(){return notificationType;} public void setNotificationType(String v){notificationType=v;}
 public boolean isActive(){return active;} public void setActive(boolean v){active=v;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}