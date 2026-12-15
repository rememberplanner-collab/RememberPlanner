import {Component,inject} from '@angular/core';import {ApiService,MetricEntry} from '../../core/api.service';
@Component({selector:'app-metric',standalone:true,templateUrl:'./metric.html',styleUrl:'./metric.scss'})
export class Metric{api=inject(ApiService);items:MetricEntry[]=[];constructor(){this.load()}load(){this.api.metrics().subscribe(x=>this.items=x)}add(){const type=prompt('Tipo da métrica (Estudo, Leitura, Exercício):');if(!type)return;const m=Number(prompt('Minutos:')||0);this.api.createMetric({type,minutes:m}).subscribe(()=>this.load())}}
