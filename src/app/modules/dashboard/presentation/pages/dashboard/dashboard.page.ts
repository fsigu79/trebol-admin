import { Component, ViewEncapsulation } from '@angular/core';
import { MaterialModule } from '@shared/ui/material.module';
import { AppMathewAndersonComponent } from '../../components/mathew-anderson/mathew-anderson.component';
import { AppTopCardsComponent } from '../../components/top-cards/top-cards.component';
import { AppRevenueUpdatesComponent } from '../../components/revenue-updates/revenue-updates.component';
import { AppYearlyBreakupComponent } from '../../components/yearly-breakup/yearly-breakup.component';
import { AppMonthlyEarningsComponent } from '../../components/monthly-earnings/monthly-earnings.component';
import { AppRecentTransactionsComponent } from '../../components/recent-transactions/recent-transactions.component';
import { AppTopProjectsComponent } from '../../components/top-projects/top-projects.component';

@Component({
  selector: 'app-dashboard-page',
  imports: [
    MaterialModule,
    AppMathewAndersonComponent,
    AppTopCardsComponent,
    AppRevenueUpdatesComponent,
    AppYearlyBreakupComponent,
    AppMonthlyEarningsComponent,
    AppRecentTransactionsComponent,
    AppTopProjectsComponent
  ],
  templateUrl: './dashboard.page.html',
  encapsulation: ViewEncapsulation.None,
})
export class DashboardPage { }
