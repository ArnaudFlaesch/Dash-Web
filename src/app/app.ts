import { Component } from "@angular/core";
import { RouterOutlet } from "@angular/router";

/** The redirection to the login page of a user without a valid token is done by the authGuard */
@Component({
  selector: "dash-root",
  template: "<router-outlet />",
  imports: [RouterOutlet]
})
export class App {}
