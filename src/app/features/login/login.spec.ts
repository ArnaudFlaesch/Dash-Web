import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, provideHttpClientTesting } from "@angular/common/http/testing";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter, Router } from "@angular/router";
import { vi } from "vitest";
import { AuthService } from "@core/auth/auth-service";
import { ErrorHandlerService } from "@core/error-handler/error-handler-service";
import { environment } from "@environments/environment";
import { Home } from "@features/home/home";
import { getElement, queryElement } from "@testing/dom";
import { Login } from "./login";

describe("Login", () => {
  let fixture: ComponentFixture<Login>;
  let httpTestingController: HttpTestingController;

  const loginUrl = environment.backend_url + "/auth/login";

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: "login",
            component: Login
          },
          {
            path: "home",
            component: Home
          }
        ]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    httpTestingController = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTestingController.verify();
    localStorage.removeItem("user");
  });

  async function typeInInput(selector: string, value: string): Promise<void> {
    const input = getElement(fixture, selector, HTMLInputElement);
    input.value = value;
    input.dispatchEvent(new Event("input"));
    await fixture.whenStable();
  }

  it("Should not log in when the form is submitted empty", async () => {
    const loginSpy = vi.spyOn(TestBed.inject(AuthService), "login");
    await fixture.whenStable();
    expect(getElement(fixture, "#input-username", HTMLInputElement).value).toBe("");
    expect(getElement(fixture, "#input-password", HTMLInputElement).value).toBe("");

    getElement(fixture, "#login-form", HTMLFormElement).dispatchEvent(new Event("submit"));
    await fixture.whenStable();
    expect(loginSpy).toHaveBeenCalledTimes(0);
    httpTestingController.expectNone(loginUrl);
  });

  it("Should login as demo", async () => {
    const userData = {
      accessToken: "accessToken",
      id: 2,
      username: "admintest",
      email: "admin@email.com",
      roles: ["ROLE_ADMIN"],
      tokenType: "Bearer"
    };
    vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
    const loginSpy = vi.spyOn(TestBed.inject(AuthService), "login");
    await fixture.whenStable();
    getElement(fixture, "button[mat-stroked-button]", HTMLButtonElement).click();
    const request = httpTestingController.expectOne(loginUrl);
    request.flush(userData);
    expect(loginSpy).toHaveBeenCalledWith("demo", "demo");
  });

  it("Should fail to login with wrong credentials", async () => {
    const handleLoginErrorSpy = vi.spyOn(TestBed.inject(ErrorHandlerService), "handleLoginError");
    await fixture.whenStable();
    await typeInInput("#input-username", "userName");
    await typeInInput("#input-password", "password");
    const loginButton = getElement(fixture, "#login-button", HTMLButtonElement);
    loginButton.click();
    await fixture.whenStable();
    expect(queryElement(fixture, "mat-spinner")).not.toBeNull();

    const request = httpTestingController.expectOne(loginUrl);
    request.flush("Bad credentials", {
      status: 400,
      statusText: "Bad Request"
    });
    await vi.waitFor(() => {
      expect(handleLoginErrorSpy).toHaveBeenCalled();
    });
    await fixture.whenStable();

    expect(queryElement(fixture, "mat-spinner")).toBeNull();
    expect(loginButton.disabled).toBe(false);
  });

  it("Should display the login form with the login button disabled", async () => {
    await fixture.whenStable();
    expect(getElement(fixture, "#login-page-title", HTMLElement).textContent.trim()).toBe("Dash");
    expect(getElement(fixture, "#login-page-subtitle", HTMLElement).textContent.trim()).toBe(
      "Votre tableau de bord personnel"
    );
    expect(getElement(fixture, "#dash-logo", HTMLElement).getAttribute("alt")).toBe("dash logo");
    expect(getElement(fixture, "#input-username", HTMLElement).getAttribute("placeholder")).toBe(
      "Username"
    );
    expect(getElement(fixture, "#input-password", HTMLElement).getAttribute("placeholder")).toBe(
      "Password"
    );
    expect(getElement(fixture, "#login-separator", HTMLElement).textContent.trim()).toBe("ou");
    expect(getElement(fixture, "#login-button-label", HTMLElement).textContent.trim()).toBe(
      "Se connecter"
    );
    expect(getElement(fixture, "#login-button", HTMLButtonElement).disabled).toBe(true);
    expect(queryElement(fixture, "mat-spinner")).toBeNull();
  });

  it("Should show and hide the password", async () => {
    await fixture.whenStable();
    const passwordInput = getElement(fixture, "#input-password", HTMLInputElement);
    const toggleButton = getElement(fixture, "button[matSuffix]", HTMLButtonElement);
    expect(passwordInput.type).toBe("password");
    expect(toggleButton.getAttribute("aria-label")).toBe("Afficher le mot de passe");

    toggleButton.click();
    await fixture.whenStable();
    expect(passwordInput.type).toBe("text");
    expect(toggleButton.getAttribute("aria-label")).toBe("Masquer le mot de passe");
    expect(toggleButton.textContent.trim()).toBe("visibility_off");

    toggleButton.click();
    await fixture.whenStable();
    expect(passwordInput.type).toBe("password");
  });

  it("Should keep the login button disabled when the username is blank", async () => {
    await fixture.whenStable();
    await typeInInput("#input-username", "   ");
    await typeInInput("#input-password", "password");
    expect(getElement(fixture, "#login-button", HTMLButtonElement).disabled).toBe(true);
  });

  it("Should log in with the typed credentials then go to the home page", async () => {
    const navigateSpy = vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
    await fixture.whenStable();
    await typeInInput("#input-username", "admin");
    await typeInInput("#input-password", "password");
    const loginButton = getElement(fixture, "#login-button", HTMLButtonElement);
    expect(loginButton.disabled).toBe(false);

    loginButton.click();
    await fixture.whenStable();
    expect(queryElement(fixture, "mat-spinner")).not.toBeNull();
    expect(loginButton.disabled).toBe(true);
    // The demo login can't be sent while a login is in progress
    expect(getElement(fixture, "button[mat-stroked-button]", HTMLButtonElement).disabled).toBe(
      true
    );

    const request = httpTestingController.expectOne(loginUrl);
    expect(request.request.body).toEqual({ username: "admin", password: "password" });
    request.flush({ id: 1, username: "admin", accessToken: "token", roles: [] });
    await vi.waitFor(() => {
      expect(navigateSpy).toHaveBeenCalledWith(["home"]);
    });
    await fixture.whenStable();
    expect(queryElement(fixture, "mat-spinner")).toBeNull();
  });

  it("Should link the logo to the home page", async () => {
    await fixture.whenStable();
    expect(getElement(fixture, "#logo-container", HTMLElement).getAttribute("href")).toBe("/home");
  });

  it("Should log in with the demo account from the demo button", async () => {
    vi.spyOn(TestBed.inject(Router), "navigate").mockResolvedValue(true);
    await fixture.whenStable();
    const demoButton = getElement(fixture, "button[mat-stroked-button]", HTMLButtonElement);
    expect(demoButton.textContent).toContain("Essayer la démo");

    demoButton.click();
    const request = httpTestingController.expectOne(loginUrl);
    expect(request.request.body).toEqual({ username: "demo", password: "demo" });
    request.flush({ id: 2, username: "demo", accessToken: "token", roles: [] });
  });
});
