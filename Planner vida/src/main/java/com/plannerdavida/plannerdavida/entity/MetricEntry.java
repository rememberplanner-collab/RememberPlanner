package com.plannerdavida.plannerdavida.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDate;

@Entity @Table(name="metric_entries")
public class MetricEntry {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @Column(nullable=false) private String type;
 @Column(nullable=false) private Integer minutes=0;
 @Column(nullable=false) private LocalDate entryDate;
 @JsonIgnore
 @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="user_id") private User user;
 public MetricEntry() {}
 public Long getId(){return id;} public String getType(){return type;} public void setType(String v){type=v;}
 public Integer getMinutes(){return minutes;} public void setMinutes(Integer v){minutes=v;}
 public LocalDate getEntryDate(){return entryDate;} public void setEntryDate(LocalDate v){entryDate=v;}
 public User getUser(){return user;} public void setUser(User v){user=v;}
}
