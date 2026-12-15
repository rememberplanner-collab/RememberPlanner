package com.plannerdavida.plannerdavida.controller;
import com.plannerdavida.plannerdavida.entity.*; import com.plannerdavida.plannerdavida.repository.*; import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus; import org.springframework.web.bind.annotation.*; import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate; import java.util.*;

@RestController
@RequestMapping("/api/medications")
public class MedicationController {
 private final MedicationRepository repo; private final MedicationTakenRepository taken; private final UserService users;
 public MedicationController(MedicationRepository repo,MedicationTakenRepository taken,UserService users){this.repo=repo;this.taken=taken;this.users=users;}
 @GetMapping public List<Medication> all(){
  System.out.println("[MEDICATION] GET /api/medications recebido");
  Long userId = users.defaultUser().getId();
  System.out.println("[MEDICATION] buscando medicamentos do userId=" + userId);
  List<Medication> result = repo.findByUserIdAndActiveTrueOrderByTimeAsc(userId);
  System.out.println("[MEDICATION] GET concluído: " + result.size() + " medicamento(s)");
  return result;
}
 @GetMapping("/taken") public List<MedicationTaken> day(@RequestParam LocalDate date){return taken.findByMedicationUserIdAndTakenDate(users.defaultUser().getId(),date);}
 @PostMapping public Medication create(@RequestBody Medication x){
  System.out.println("[MEDICATION] POST /api/medications recebido: " + x.getName() + " @ " + x.getTime());
  x.setUser(users.defaultUser()); x.setActive(true);
  if(x.getNotificationType()==null||x.getNotificationType().isBlank()) x.setNotificationType("browser");
  Medication saved = repo.saveAndFlush(x);
  System.out.println("[MEDICATION] salvo com id=" + saved.getId());
  return saved;
 }
 @PutMapping("/{id}") public Medication update(@PathVariable Long id,@RequestBody Medication d){var x=repo.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));x.setName(d.getName());x.setTime(d.getTime());x.setDosage(d.getDosage());x.setQuantity(d.getQuantity());x.setFrequency(d.getFrequency());x.setStartDate(d.getStartDate());x.setEndDate(d.getEndDate());x.setNotes(d.getNotes());x.setNotificationType(d.getNotificationType());x.setActive(d.isActive());return repo.save(x);}
 @DeleteMapping("/{id}") public void delete(@PathVariable Long id){Medication x=repo.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));repo.delete(x);}
 @PostMapping("/{id}/taken") public MedicationTaken toggle(@PathVariable Long id,@RequestParam LocalDate date){Long userId=users.defaultUser().getId();var m=repo.findByIdAndUserId(id,userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));var e=taken.findByMedicationIdAndTakenDateAndMedicationUserId(id,date,userId);if(e.isPresent()){taken.delete(e.get());return null;}var t=new MedicationTaken();t.setMedication(m);t.setTakenDate(date);return taken.save(t);}
}