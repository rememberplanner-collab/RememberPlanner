package com.plannerdavida.plannerdavida.controller;

import com.plannerdavida.plannerdavida.entity.MetricEntry;
import com.plannerdavida.plannerdavida.repository.MetricEntryRepository;
import com.plannerdavida.plannerdavida.service.UserService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api/metrics")
public class MetricEntryController {
    private final MetricEntryRepository repository;
    private final UserService users;
    public MetricEntryController(MetricEntryRepository repository, UserService users) { this.repository=repository; this.users=users; }


@GetMapping public List<MetricEntry> day(@RequestParam(required=false) LocalDate date){return repository.findByUserIdAndEntryDate(users.defaultUser().getId(),date==null?LocalDate.now():date);}
@PostMapping public MetricEntry create(@RequestBody MetricEntry x){x.setUser(users.defaultUser());if(x.getEntryDate()==null)x.setEntryDate(LocalDate.now());return repository.save(x);}
@DeleteMapping("/{id}") public void delete(@PathVariable Long id){MetricEntry x=repository.findByIdAndUserId(id,users.defaultUser().getId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));repository.delete(x);}

}
