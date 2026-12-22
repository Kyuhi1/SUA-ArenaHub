package si.feri.arenahub.statusmonitor;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

// Status Monitor – teče v oblaku, sprejema heartbeate storitev in vrača njihovo stanje.
@SpringBootApplication
public class Application {

    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

}
