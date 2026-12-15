package com.plannerdavida.plannerdavida.entity;

import jakarta.persistence.*;
import java.time.LocalDate;

@Entity @Table(name="medication_taken", uniqueConstraints=@UniqueConstraint(columnNames={"medication_id","taken_date"}))
public class MedicationTaken {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) private Long id;
 @ManyToOne(fetch=FetchType.LAZY, optional=false) @JoinColumn(name="medication_id") private Medication medication;
 @Column(name="taken_date", nullable=false) private LocalDate takenDate;
 public MedicationTaken() {}
 public Long getId(){return id;} public Medication getMedication(){return medication;} public void setMedication(Medication v){medication=v;}
 public LocalDate getTakenDate(){return takenDate;} public void setTakenDate(LocalDate v){takenDate=v;}
}
